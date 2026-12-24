import { FUSION_WINDOW_MS, JUTSU_BY_ID, STAGE_BY_ID, type CombatState, type Stage } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { fakeMember, type FakeSocket } from "../test/fakes";
import { Lobby } from "./Lobby";
import { moveMember, syncMember, type Member } from "./Room";
import { StoryBattle } from "./StoryBattle";

const cooldown = (id: string) => JUTSU_BY_ID.get(id)!.cooldownMs;
const states = (client: FakeSocket) => client.sent<CombatState>("combatState");

function kakashi() {
  const { member, client } = fakeMember(new Lobby(), "me");
  member.player.selectCharacter("kakashi", 0);
  return { member, client };
}

/** Weave (100 ms per sign) and cast, so the cast goes off exactly at `at`. */
function castAt(member: Member, jutsuId: string, at: number) {
  const { signs } = JUTSU_BY_ID.get(jutsuId)!;
  signs.forEach((sign, i) => member.player.addSign(sign, at - (signs.length - 1 - i) * 100));
  const result = member.player.cast(jutsuId, at);
  if (!result.ok) throw new Error(result.reason);
  return result;
}

describe("combatState", () => {
  it("sends the time left on the cooldown, the guard and the fusion window", () => {
    const { member, client } = kakashi();
    castAt(member, "earth_wall", 1000);
    syncMember(member, true, 1200);
    expect(states(client).at(-1)).toEqual({
      playerId: "me",
      cooldowns: { earth_wall: cooldown("earth_wall") - 200 },
      guards: [{ jutsuId: "earth_wall", left: 70, msLeft: 4800 }],
      fusion: { jutsuId: "earth_wall", msLeft: FUSION_WINDOW_MS - 200 },
      boosted: false,
    });
  });

  it("is sent when something changes or runs out, not because time passes", () => {
    const { member, client } = kakashi();
    syncMember(member, true, 0);
    castAt(member, "earth_wall", 1000);
    for (let t = 1000; t <= 10_000; t += 50) syncMember(member, false, t);
    // start, the cast, then: fusion window over (2.5 s), wall gone (6 s), cooldown over (9 s)
    expect(states(client)).toHaveLength(5);
    expect(states(client).at(-1)).toMatchObject({ cooldowns: {}, guards: [], fusion: null });
  });

  it("a wall's shield shrinks with every hit, and a dodge shows no shield", () => {
    const { member, client } = kakashi();
    castAt(member, "earth_wall", 1000);
    castAt(member, "substitution", 1500);
    member.player.guards.block(40, "fire", 1600); // dodged
    member.player.boostNextAttack();
    member.player.guards.block(40, "fire", 1700);
    syncMember(member, false, 1700);
    expect(states(client).at(-1)).toMatchObject({ guards: [{ jutsuId: "earth_wall", left: 30 }], boosted: true });
    castAt(member, "clone", 2500);
    member.player.guards.clear();
    member.player.guards.raise(JUTSU_BY_ID.get("substitution")!, 2500);
    syncMember(member, false, 2500);
    expect(states(client).at(-1)!.guards).toEqual([{ jutsuId: "substitution", left: null, msLeft: 1500 }]);
  });

  it("there's no fusion window after a non-elemental jutsu or a fusion", () => {
    const { member } = kakashi();
    castAt(member, "kunai_throw", 1000);
    expect(member.player.combatTimers(1000).fusion).toBeNull();
    castAt(member, "fireball", 2000);
    expect(member.player.combatTimers(2000).fusion).toEqual({ jutsuId: "fireball", until: 2000 + FUSION_WINDOW_MS });
    castAt(member, "wind_blade", 2500); // firestorm
    expect(member.player.combatTimers(2500).fusion).toBeNull();
  });

  it("the no-cooldowns cheat hides cooldowns that were already running", () => {
    const { member } = kakashi();
    castAt(member, "fireball", 1000);
    member.player.cheats.noCooldowns = true;
    expect(member.player.combatTimers(1100).cooldowns).toEqual({});
  });

  it("in a battle you see the opponent's guards, but not their cooldowns or fusion window", () => {
    const { member, client } = kakashi();
    const battle = new StoryBattle(STAGE_BY_ID.get("ch1-1") as Stage, "me", { now: 0 });
    moveMember(member, battle);
    battle.opponent.useCharacter(member.player.currentCharacter!, 0); // the dummy can't cast
    castAt({ ...member, player: battle.opponent }, "earth_wall", 1000);
    battle.tick(1000);
    expect(states(client).at(-1)).toEqual({
      playerId: "bot",
      cooldowns: {},
      guards: [{ jutsuId: "earth_wall", left: 70, msLeft: 5000 }],
      fusion: null,
      boosted: false,
    });
    const sent = states(client).length;
    battle.tick(1050);
    expect(states(client)).toHaveLength(sent);
  });
});
