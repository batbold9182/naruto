import { COUNTER_MULTIPLIER, JUTSU_BY_ID, type Character, type Element } from "@naruto/shared";
import { describe, expect, it, vi } from "vitest";
import { applyHit } from "./applyHit";
import { Player } from "./Player";

const attack = (power: number, element: Element) => ({ power, element, signs: ["ram"] as const });

/** No regen, so the numbers are easy to read. */
const target: Character = {
  id: "test",
  name: "Test",
  natures: [],
  maxHp: 200,
  hpRegenPerSec: 0,
  maxChakra: 0,
  chakraRegenPerSec: 0,
};

const amaterasu = {
  power: 0,
  signs: JUTSU_BY_ID.get("amaterasu")!.signs,
  element: "fire" as const,
  burn: { damagePerSec: 20, durationMs: 5000 },
};

function player(): Player {
  const p = new Player("p");
  p.useCharacter(target, 0);
  return p;
}

/** Give `p` this guard directly (weaving it is tested in Player.test.ts). */
const guard = (p: Player, jutsuId: string) => p.guards.raise(JUTSU_BY_ID.get(jutsuId)!, 0);

describe("applyHit with a burn", () => {
  it("lands the first second at once, then burns the rest", () => {
    const p = player();
    const hit = applyHit(amaterasu, p, 0);
    expect(hit).toMatchObject({ damage: 20, landed: true, counter: false, absorbed: 0 });
    expect(hit.after).toMatchObject({ hp: 180, burning: true });
    expect(p.snapshot(4000)).toMatchObject({ hp: 100, burning: false }); // 20 now + 20/s for the other 4 s
  });

  it("a counter boosts only the first tick", () => {
    const p = player();
    vi.spyOn(p, "lastElement", "get").mockReturnValue("wind"); // fire beats wind
    const hit = applyHit(amaterasu, p, 0);
    expect(hit).toMatchObject({ damage: 20 * COUNTER_MULTIPLIER, counter: true });
    expect(p.snapshot(4000).hp).toBe(200 - 20 * COUNTER_MULTIPLIER - 80);
  });

  it("a wall takes the first tick, but doesn't stop the fire", () => {
    const p = player();
    guard(p, "earth_wall");
    expect(applyHit(amaterasu, p, 0)).toMatchObject({ damage: 0, absorbed: 20, landed: true });
    expect(p.snapshot(4000).hp).toBe(200 - 80);
  });

  it("dodging avoids the fire too", () => {
    const p = player();
    guard(p, "substitution");
    expect(applyHit(amaterasu, p, 0)).toMatchObject({ damage: 0, dodged: true, landed: true });
    expect(p.snapshot(4000)).toMatchObject({ hp: 200, burning: false });
  });

  it("a fusion gets no counter bonus", () => {
    const p = player();
    vi.spyOn(p, "lastElement", "get").mockReturnValue("wind");
    const firestorm = JUTSU_BY_ID.get("firestorm")!;
    expect(applyHit(firestorm, p, 0)).toMatchObject({ damage: firestorm.power, counter: false });
  });

  it("jutsus without a burn hit as before", () => {
    const p = player();
    const hit = applyHit(attack(40, "fire"), p, 0);
    expect(hit).toMatchObject({ damage: 40, landed: true });
    expect(hit.after.burning).toBe(false);
  });

  it("Amaterasu's data burns 20/s for 5 s", () => {
    expect(JUTSU_BY_ID.get("amaterasu")?.burn).toEqual({ damagePerSec: 20, durationMs: 5000 });
  });
});

describe("applyHit against guards", () => {
  it("what a guard doesn't absorb goes through to HP", () => {
    const p = player();
    guard(p, "clone");
    expect(applyHit(attack(75, "lightning"), p, 0)).toMatchObject({
      damage: 45,
      absorbed: 30,
      dodged: false,
      after: { hp: 155, guards: [] },
    });
  });

  it("a counter wears a wall down faster", () => {
    const p = player();
    vi.spyOn(p, "lastElement", "get").mockReturnValue("wind");
    guard(p, "earth_wall");
    expect(applyHit(attack(40, "fire"), p, 0)).toMatchObject({ absorbed: 60, damage: 0, counter: true });
  });

  it("hits on a knocked-out target don't land", () => {
    const p = player();
    p.takeDamage(200, 0);
    guard(p, "earth_wall");
    expect(applyHit(attack(40, "fire"), p, 0)).toMatchObject({ landed: false, damage: 0, absorbed: 0 });
  });
});
