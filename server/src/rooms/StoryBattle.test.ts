import {
  CHARACTER_BY_ID,
  HIT_DELAY_MS,
  JUTSU_BY_ID,
  STAGE_BY_ID,
  opponentMaxHp,
  type HitLanded,
  type Jutsu,
  type PlayerSnapshot,
  type Stage,
} from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { BOT_START_DELAY_MS } from "../ai/Bot";
import { seededRng } from "../balance/simulate";
import { DojoRoom } from "./DojoRoom";
import { moveMember } from "./Room";
import { StoryBattle, opponentCharacter } from "./StoryBattle";
import { fakeIo, fakeMember } from "../test/fakes";

const stage = (id: string) => STAGE_BY_ID.get(id) as Stage;
const jutsu = (id: string) => JUTSU_BY_ID.get(id) as Jutsu;

const DUMMY_HP = opponentMaxHp(stage("ch1-1"));
const FIREBALL = jutsu("fireball").power;

/** A human (Sasuke by default) moved from the dojo into a battle for `stageId`, at t=0. */
function setup(stageId: string, characterId = "sasuke") {
  const lobby = new DojoRoom(fakeIo().io);
  const { member, client } = fakeMember(lobby, "human");
  member.player.selectCharacter(characterId, 0);
  const battle = new StoryBattle(stage(stageId), "human", { now: 0, rng: seededRng(7) });
  moveMember(member, battle);
  return { lobby, member, client, battle };
}

/** Human weaves and casts a jutsu at time `t` (signs 100 ms apart). Returns the cast time; it lands HIT_DELAY_MS later. */
function humanCasts(ctx: ReturnType<typeof setup>, jutsuId: string, t: number): number {
  for (const sign of jutsu(jutsuId).signs) {
    ctx.member.player.addSign(sign, t);
    t += 100;
  }
  const result = ctx.member.player.cast(jutsuId, t);
  if (!result.ok) throw new Error(`cast failed: ${result.reason}`);
  ctx.battle.onCast(ctx.member, result, t);
  return t;
}

describe("opponentCharacter", () => {
  it("uses the roster character, or a stand-in for dummies", () => {
    expect(opponentCharacter(stage("ch1-4"))).toBe(CHARACTER_BY_ID.get("sasuke"));
    // A stage can give the opponent less HP; the playable character keeps theirs.
    expect(opponentCharacter(stage("ch1-2"))).toEqual({ ...CHARACTER_BY_ID.get("sakura"), maxHp: 150 });
    expect(opponentCharacter(stage("ch1-1"))).toMatchObject({ id: "dummy", name: "Training Dummy", maxHp: DUMMY_HP });
  });
});

describe("StoryBattle", () => {
  it("starts: the human moves in, gets full HP and the opponent's stats", () => {
    const { member, client, battle } = setup("ch1-1");
    expect(member.room).toBe(battle);
    expect(client.rooms).toEqual([]); // left the dojo broadcast room
    expect(client.sent("battleStarted")[0]).toMatchObject({
      stageId: "ch1-1",
      opponent: { hp: DUMMY_HP, maxHp: DUMMY_HP },
    });
  });

  it("the human's casts hit the opponent and are reported with the real damage", () => {
    const ctx = setup("ch1-1");
    const t = humanCasts(ctx, "fireball", 0);
    expect(ctx.client.sent("castResolved")[0]).toMatchObject({ playerId: "human", jutsuId: "fireball" });
    ctx.battle.tick(t + HIT_DELAY_MS);
    expect(ctx.client.sent("hitLanded")).toMatchObject([
      { byPlayerId: "human", targetId: "bot", jutsuId: "fireball", damage: FIREBALL, hp: DUMMY_HP - FIREBALL },
    ]);
    expect(ctx.client.sent<PlayerSnapshot>("opponentState").at(-1)).toMatchObject({ hp: DUMMY_HP - FIREBALL });
    expect(ctx.battle.isFinished).toBe(false);
  });

  it("beating the opponent wins, and the human stays in the finished battle until they leave", () => {
    const ctx = setup("ch1-1");
    const t = humanCasts(ctx, "fireball", 0);
    const t2 = humanCasts(ctx, "chidori", t + 100); // together more than the dummy's HP
    expect(ctx.battle.isFinished).toBe(false); // still in the air
    ctx.battle.tick(t2 + HIT_DELAY_MS);
    expect(ctx.client.sent("battleEnded")).toEqual([{ stageId: "ch1-1", won: true }]);
    expect(ctx.battle.isFinished).toBe(true);
    expect(ctx.member.room).toBe(ctx.battle);
    expect(ctx.client.rooms).toEqual([]); // not back in the dojo yet
  });

  it("a burn can win between hits: Amaterasu burns the dummy down, and the battle ends on a tick", () => {
    const ctx = setup("ch1-1", "itachi");
    ctx.battle.opponent.takeDamage(DUMMY_HP - 60, 0); // 60 HP left, no regen
    const t = humanCasts(ctx, "amaterasu", 0) + HIT_DELAY_MS;
    ctx.battle.tick(t);
    expect(ctx.client.sent<PlayerSnapshot>("opponentState").at(-1)).toMatchObject({ hp: 40, burning: true }); // first second
    expect(ctx.battle.isFinished).toBe(false);

    ctx.battle.tick(t + 1500); // 40 − 30
    expect(ctx.battle.isFinished).toBe(false);
    expect(ctx.client.sent<PlayerSnapshot>("opponentState").at(-1)).toMatchObject({ hp: 10, burning: true });

    ctx.battle.tick(t + 2000); // 10 − 10 → down, with no new cast
    expect(ctx.client.sent("battleEnded")).toEqual([{ stageId: "ch1-1", won: true }]);
  });

  it("the opponent attacks: its signs are shown, then its cast damages the human", () => {
    const ctx = setup("ch1-4"); // vs Sasuke
    for (let t = 0; t <= BOT_START_DELAY_MS + 20_000; t += 50) ctx.battle.tick(t);
    expect(ctx.client.sent("opponentSign").length).toBeGreaterThan(0);
    const botCasts = ctx.client.sent<{ playerId: string }>("castResolved").filter((c) => c.playerId === "bot");
    expect(botCasts.length).toBeGreaterThan(0);
    expect(ctx.client.sent<HitLanded>("hitLanded").filter((h) => h.targetId === "human").length).toBeGreaterThan(0);
  });

  it("losing all HP loses the battle, and the last HP sent is 0 (not a healed value)", () => {
    const ctx = setup("ch1-6", "kakashi");
    for (let t = 0; t <= 120_000 && !ctx.battle.isFinished; t += 50) ctx.battle.tick(t);
    expect(ctx.client.sent("battleEnded")).toEqual([{ stageId: "ch1-6", won: false }]);
    expect(ctx.client.sent<PlayerSnapshot>("stateSync").at(-1)).toMatchObject({ hp: 0, knockedOut: true });
    expect(ctx.member.room).toBe(ctx.battle);
  });

  it("the training dummy never attacks", () => {
    const ctx = setup("ch1-1");
    for (let t = 0; t <= 20_000; t += 100) ctx.battle.tick(t);
    expect(ctx.client.sent("opponentSign")).toEqual([]);
    expect(ctx.client.sent("hitLanded")).toEqual([]);
  });

  it("removing the human stops the battle", () => {
    const ctx = setup("ch1-4");
    ctx.battle.remove(ctx.member);
    const before = ctx.client.emitted.length;
    ctx.battle.tick(BOT_START_DELAY_MS + 1000);
    expect(ctx.client.emitted.length).toBe(before);
  });
});

describe("hits land after a delay", () => {
  const hp = (ctx: ReturnType<typeof setup>) => ctx.battle.opponent.snapshot(0).hp;

  it("the cast is announced at once; the damage comes when it lands", () => {
    const ctx = setup("ch1-1");
    const t = humanCasts(ctx, "fireball", 0);
    expect(ctx.client.sent("castResolved")).toHaveLength(1);
    expect(hp(ctx)).toBe(DUMMY_HP);
    ctx.battle.tick(t + HIT_DELAY_MS - 1);
    expect(hp(ctx)).toBe(DUMMY_HP);
    ctx.battle.tick(t + HIT_DELAY_MS);
    expect(hp(ctx)).toBe(DUMMY_HP - FIREBALL);
  });

  it("attacks still in the air when the battle ends or the human leaves never land", () => {
    const ended = setup("ch1-1", "kakashi");
    ended.battle.opponent.takeDamage(DUMMY_HP - 10, 0); // the next hit ends it
    const t = humanCasts(ended, "raikiri", 0);
    humanCasts(ended, "kunai_throw", t + 100);
    for (let now = t; now <= t + 5000; now += 50) ended.battle.tick(now);
    expect(ended.client.sent("hitLanded")).toHaveLength(1);
    expect(ended.client.sent("battleEnded")).toHaveLength(1);

    const left = setup("ch1-1");
    const t2 = humanCasts(left, "fireball", 0);
    left.battle.remove(left.member);
    left.battle.tick(t2 + HIT_DELAY_MS);
    expect(hp(left)).toBe(DUMMY_HP);
  });
});

describe("practice fights with goals (the Academy)", () => {
  const progress = (ctx: ReturnType<typeof setup>) => ctx.client.sent<{ done: number[] }>("goalProgress").at(-1)?.done;
  const until = (ctx: ReturnType<typeof setup>, from: number, to: number) => {
    for (let t = from; t <= to; t += 50) ctx.battle.tick(t);
  };

  it("the goals start at zero, and a normal stage has none", () => {
    expect(progress(setup("academy-signs", "genin"))).toEqual([0, 0]);
    expect(setup("ch1-1").client.sent("goalProgress")).toEqual([]);
  });

  it("hits fill the goals, and the last one wins the fight", () => {
    const ctx = setup("academy-signs", "genin");
    const [kunai, shuriken] = stage("academy-signs").goals!;
    let t = 0;
    for (let i = 0; i < kunai!.times; i++) {
      const cast = humanCasts(ctx, "kunai_throw", t);
      t = cast + 1500;
      until(ctx, cast, t);
    }
    expect(progress(ctx)).toEqual([kunai!.times, 0]);
    expect(ctx.battle.isFinished).toBe(false);
    for (let i = 0; i < shuriken!.times; i++) {
      const cast = humanCasts(ctx, "shuriken_barrage", t);
      t = cast + 3000;
      until(ctx, cast, t);
    }
    expect(progress(ctx)).toEqual([kunai!.times, shuriken!.times]);
    expect(ctx.client.sent("battleEnded")).toEqual([{ stageId: "academy-signs", won: true }]);
  });

  it("nobody can be knocked out: only the goals end it", () => {
    const ctx = setup("academy-elements", "genin");
    ctx.battle.tick(0);
    ctx.battle.opponent.takeDamage(10_000, 0);
    until(ctx, 0, 90_000);
    expect(ctx.client.sent<HitLanded>("hitLanded").filter((h) => h.targetId === "human").length).toBeGreaterThan(8);
    expect(ctx.member.player.snapshot(90_000)).toMatchObject({ knockedOut: false });
    expect(ctx.client.sent("battleEnded")).toEqual([]);
  });

  it("dodging and blocking count", () => {
    const ctx = setup("academy-guards", "genin");
    let guard: string | null = "substitution";
    for (let t = 0; t <= 60_000 && !ctx.battle.isFinished; t += 50) {
      const thrown = ctx.client.sent<{ playerId: string }>("castResolved").filter((c) => c.playerId === "bot").length;
      const landed = ctx.client.sent<HitLanded>("hitLanded").length;
      // An attack is in the air: answer it with a guard (whichever is ready).
      if (thrown > landed && guard) {
        const ready = ["substitution", "clone"].find((id) => !ctx.member.player.isOnCooldown(id, t));
        if (ready) humanCasts(ctx, ready, t);
        guard = null;
      } else if (thrown === landed) guard = "next";
      ctx.battle.tick(t);
    }
    expect(ctx.client.sent("battleEnded")).toEqual([{ stageId: "academy-guards", won: true }]);
  });

  it("the element practice lends you Naruto: Wind Blade counters Lightning Spear", () => {
    const ctx = setup("academy-elements", "genin");
    expect(ctx.member.player.characterId).toBe("naruto");
    let t = 0;
    while (ctx.battle.opponent.lastElement !== "lightning") ctx.battle.tick((t += 50));
    const cast = humanCasts(ctx, "wind_blade", t);
    until(ctx, cast, cast + HIT_DELAY_MS + 50);
    expect(progress(ctx)).toEqual([1]);
  });

  it("the fusion practice lends you Sakura: Earth Wall, then Water Wall", () => {
    const ctx = setup("academy-fusion", "genin");
    const first = humanCasts(ctx, "earth_wall", 0);
    const second = humanCasts(ctx, "water_wall", first + 200);
    until(ctx, second, second + HIT_DELAY_MS + 50);
    expect(progress(ctx)).toEqual([1]);
  });

  it("you get your own character back when you leave", () => {
    const ctx = setup("academy-fusion", "genin");
    moveMember(ctx.member, ctx.lobby);
    expect(ctx.member.player.characterId).toBe("genin");
    ctx.member.player.reset(0);
    expect(ctx.member.player.takeDamage(10_000, 0)).toBe(true);
    expect(ctx.member.player.snapshot(0).hp).toBe(0); // and can be knocked out again
  });

  it("the undying cheat still works in a normal stage", () => {
    const ctx = setup("ch1-1");
    ctx.member.player.cheats.undyingOpponent = true;
    ctx.battle.tick(0);
    ctx.battle.opponent.takeDamage(10_000, 0);
    ctx.battle.tick(50);
    expect(ctx.battle.isFinished).toBe(false);
  });
});

describe("last element", () => {
  it("is sent for both fighters, and guards don't change it", () => {
    const ctx = setup("ch1-1", "sakura");
    const mine = () => ctx.client.sent<PlayerSnapshot>("stateSync").at(-1)!.lastElement;
    ctx.battle.tick(0);
    expect(mine()).toBeNull();
    const t = humanCasts(ctx, "oka_shoten", 0);
    ctx.battle.tick(t);
    expect(mine()).toBe("earth");
    ctx.battle.tick(humanCasts(ctx, "water_wall", t + 2000));
    expect(mine()).toBe("earth");
    expect(ctx.client.sent<PlayerSnapshot>("opponentState").at(-1)!.lastElement).toBeNull(); // a dummy never attacks
  });
});
