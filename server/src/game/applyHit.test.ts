import { COUNTER_MULTIPLIER, JUTSU_BY_ID, type Character } from "@naruto/shared";
import { describe, expect, it, vi } from "vitest";
import { applyHit } from "./applyHit";
import { Player } from "./Player";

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

const amaterasu = { power: 0, element: "fire" as const, burn: { damagePerSec: 20, durationMs: 5000 } };

function player(defense = { lastElement: null as "wind" | null, guardReduction: 0 }): Player {
  const p = new Player("p");
  p.useCharacter(target, 0);
  vi.spyOn(p, "defense").mockReturnValue(defense);
  return p;
}

describe("applyHit with a burn", () => {
  it("lands the first second at once, then burns the rest", () => {
    const p = player();
    const hit = applyHit(amaterasu, p, 0);
    expect(hit).toMatchObject({ damage: 20, landed: true, counter: false, guarded: false });
    expect(hit.after).toMatchObject({ hp: 180, burning: true });
    expect(p.snapshot(4000)).toMatchObject({ hp: 100, burning: false }); // 20 now + 20/s for the other 4 s
  });

  it("a counter boosts only the first tick", () => {
    const p = player({ lastElement: "wind", guardReduction: 0 }); // fire beats wind
    const hit = applyHit(amaterasu, p, 0);
    expect(hit).toMatchObject({ damage: 20 * COUNTER_MULTIPLIER, counter: true });
    expect(p.snapshot(4000).hp).toBe(200 - 20 * COUNTER_MULTIPLIER - 80);
  });

  it("a guard reduces only the first tick", () => {
    const p = player({ lastElement: null, guardReduction: 0.5 });
    const hit = applyHit(amaterasu, p, 0);
    expect(hit).toMatchObject({ damage: 10, guarded: true });
    expect(p.snapshot(4000).hp).toBe(200 - 10 - 80);
  });

  it("doesn't burn if the hit doesn't land", () => {
    const p = player({ lastElement: null, guardReduction: 1 }); // fully blocked
    const hit = applyHit(amaterasu, p, 0);
    expect(hit.landed).toBe(false);
    expect(p.snapshot(0).burning).toBe(false);
  });

  it("jutsus without a burn hit as before", () => {
    const p = player();
    const hit = applyHit({ power: 40, element: "fire" }, p, 0);
    expect(hit).toMatchObject({ damage: 40, landed: true });
    expect(hit.after.burning).toBe(false);
  });

  it("Amaterasu's data burns 20/s for 5 s", () => {
    expect(JUTSU_BY_ID.get("amaterasu")?.burn).toEqual({ damagePerSec: 20, durationMs: 5000 });
  });
});
