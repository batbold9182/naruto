import {
  CHARACTER_BY_ID,
  HIT_DELAY_MS,
  JUTSU_BY_ID,
  STAGE_BY_ID,
  type Character,
  type DevCheats,
  type Stage,
} from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { BOT_START_DELAY_MS } from "../ai/Bot";
import { cheatsEnabled } from "../config";
import { applyHit } from "../game/applyHit";
import { Player } from "../game/Player";
import { handleConnection } from "../net/connection";
import { Lobby } from "../rooms/Lobby";
import { moveMember } from "../rooms/Room";
import { StoryBattle } from "../rooms/StoryBattle";
import { fakeRooms, fakeSocket } from "../test/fakes";

function connect(devCheats: boolean) {
  const lobby = new Lobby();
  const client = fakeSocket("p1");
  const member = handleConnection(client.socket, { ...fakeRooms(), lobby }, "test", devCheats);
  return { lobby, client, member };
}

/** A player as `characterId` who has woven `jutsuId`'s signs at time `t` (100 ms apart). Returns the cast time. */
function weave(p: Player, jutsuId: string, t: number): number {
  for (const sign of JUTSU_BY_ID.get(jutsuId)!.signs) {
    p.addSign(sign, t);
    t += 100;
  }
  return t;
}

function player(characterId: string): Player {
  const p = new Player("p");
  p.useCharacter(CHARACTER_BY_ID.get(characterId) as Character, 0);
  return p;
}

describe("cheatsEnabled", () => {
  it("needs --cheats, and never in production", () => {
    expect(cheatsEnabled(["node", "index.ts", "--cheats"], "development")).toBe(true);
    expect(cheatsEnabled(["node", "index.ts", "--cheats"], undefined)).toBe(true);
    expect(cheatsEnabled(["node", "index.ts"], "development")).toBe(false);
    expect(cheatsEnabled(["node", "index.ts", "--cheats"], "production")).toBe(false);
  });
});

describe("devCheats event", () => {
  it("is ignored by a normal server", () => {
    const { client, member } = connect(false);
    client.send("devCheats", { godMode: true });
    expect(member.player.cheats.godMode).toBe(false);
    expect(client.sent("devCheatsState")).toEqual([]);
  });

  it("changes only the cheats sent, and replies with all of them", () => {
    const { client, member } = connect(true);
    client.send("devCheats", { godMode: true, freeChakra: true });
    client.send("devCheats", { freeChakra: false });
    expect(member.player.cheats).toEqual({
      godMode: true,
      freeChakra: false,
      noCooldowns: false,
      passiveOpponent: false,
      undyingOpponent: false,
    });
    expect(client.sent<DevCheats>("devCheatsState").at(-1)).toEqual(member.player.cheats);
  });

  it("an empty request just reports; junk values are ignored", () => {
    const { client, member } = connect(true);
    client.send("devCheats", {});
    client.send("devCheats", { godMode: "yes", noCooldowns: 1, hacker: true });
    client.send("devCheats", null);
    expect(member.player.cheats.godMode).toBe(false);
    expect(member.player.cheats.noCooldowns).toBe(false);
    expect(client.sent("devCheatsState")).toHaveLength(3);
  });
});

describe("Player cheats", () => {
  it("free chakra: casting costs nothing", () => {
    const p = player("sasuke");
    p.cheats.freeChakra = true;
    const before = p.snapshot(0).chakra;
    const t = weave(p, "fireball", 0);
    expect(p.cast("fireball", t).ok).toBe(true);
    expect(p.snapshot(t).chakra).toBe(before);
  });

  it("no cooldowns: the same jutsu twice in a row", () => {
    const p = player("sasuke");
    p.cheats.noCooldowns = true;
    let t = weave(p, "fireball", 0);
    expect(p.cast("fireball", t).ok).toBe(true);
    t = weave(p, "fireball", t + 100);
    expect(p.cast("fireball", t).ok).toBe(true);
  });

  it("without cheats the cooldown still applies", () => {
    const p = player("sasuke");
    let t = weave(p, "fireball", 0);
    p.cast("fireball", t);
    t = weave(p, "fireball", t + 100);
    expect(p.cast("fireball", t)).toMatchObject({ ok: false });
  });

  it("god mode: hits land but take no HP and start no burn", () => {
    const p = player("sasuke");
    p.cheats.godMode = true;
    const hit = applyHit(JUTSU_BY_ID.get("amaterasu")!, p, 0);
    expect(hit.landed).toBe(true);
    expect(hit.after).toMatchObject({ hp: p.snapshot(0).maxHp, burning: false });
    expect(p.snapshot(5000).hp).toBe(p.snapshot(5000).maxHp);
  });
});

describe("passive opponent", () => {
  it("a passive story opponent never weaves or casts", () => {
    const lobby = new Lobby();
    const client = fakeSocket("human");
    const member = handleConnection(client.socket, { ...fakeRooms(), lobby }, "test", true);
    member.player.selectCharacter("sasuke", 0);
    client.send("devCheats", { passiveOpponent: true });
    const battle = new StoryBattle(STAGE_BY_ID.get("ch1-4") as Stage, "human", { now: 0 }); // vs Sasuke
    moveMember(member, battle);
    for (let t = 0; t <= BOT_START_DELAY_MS + 20_000; t += 50) battle.tick(t);
    expect(client.sent("opponentSign")).toEqual([]);
    expect(client.sent("hitLanded")).toEqual([]);
  });
});

describe("undying opponent", () => {
  /** Itachi vs the training dummy (60 HP, no regen), with cheats on. */
  function battle(cheats: Partial<DevCheats>) {
    const lobby = new Lobby();
    const client = fakeSocket("human");
    const member = handleConnection(client.socket, { ...fakeRooms(), lobby }, "test", true);
    member.player.selectCharacter("itachi", 0);
    client.send("devCheats", { noCooldowns: true, freeChakra: true, ...cheats });
    const b = new StoryBattle(STAGE_BY_ID.get("ch1-1") as Stage, "human", { now: 0 });
    moveMember(member, b);
    let t = 0;
    /** Cast and let it land. */
    const cast = (jutsuId: string) => {
      t = weave(member.player, jutsuId, t + 100);
      const result = member.player.cast(jutsuId, t);
      if (!result.ok) throw new Error(result.reason);
      b.onCast(member, result, t);
      b.tick((t += HIT_DELAY_MS));
    };
    return { client, battle: b, cast, tick: (ms: number) => b.tick((t += ms)) };
  }
  const lastHp = (client: ReturnType<typeof fakeSocket>) => client.sent<{ hp: number }>("opponentState").at(-1)?.hp;

  it("hits take HP down to 1, never to 0, and the battle goes on", () => {
    const { client, battle: b, cast } = battle({ undyingOpponent: true });
    cast("ryuka"); // 50
    cast("ryuka"); // would be −40
    cast("tsukuyomi");
    expect(lastHp(client)).toBe(1);
    expect(b.isFinished).toBe(false);
  });

  it("a burn stops at 1 too", () => {
    const { client, battle: b, cast, tick } = battle({ undyingOpponent: true });
    cast("amaterasu"); // 20 now, then 20/s for 4 s: 100 in all
    for (let i = 0; i < 60; i++) tick(100);
    expect(lastHp(client)).toBe(1);
    expect(b.isFinished).toBe(false);
  });

  it("switched off, the next hit wins", () => {
    const { client, battle: b, cast } = battle({ undyingOpponent: true });
    cast("ryuka");
    cast("ryuka");
    client.send("devCheats", { undyingOpponent: false });
    cast("ryuka");
    expect(b.isFinished).toBe(true);
    expect(client.sent("battleEnded")).toEqual([{ stageId: "ch1-1", won: true }]);
  });
});
