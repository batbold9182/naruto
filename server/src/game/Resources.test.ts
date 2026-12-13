import { KO_RESPAWN_MS, type Character } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { Resources } from "./Resources";

/** No regen, so burn damage is easy to read. */
const still: Character = {
  id: "test",
  name: "Test",
  natures: [],
  maxHp: 200,
  hpRegenPerSec: 0,
  maxChakra: 100,
  chakraRegenPerSec: 0,
};

describe("Resources burn", () => {
  it("burns perSec for the whole duration, then stops", () => {
    const r = new Resources(still, 0);
    r.ignite(20, 5000, 0);
    r.tick(1000);
    expect(r.hp).toBe(180);
    r.tick(5000);
    expect(r.hp).toBe(100); // 20/s × 5 s
    r.tick(9000);
    expect(r.hp).toBe(100); // over: no more damage
    expect(r.isBurning(9000)).toBe(false);
  });

  it("a late tick never burns past the end", () => {
    const r = new Resources(still, 0);
    r.ignite(20, 5000, 0);
    r.tick(60_000); // one tick long after the burn ended
    expect(r.hp).toBe(100);
  });

  it("gives the same total however often it ticks", () => {
    const r = new Resources(still, 0);
    r.ignite(20, 5000, 0);
    for (let t = 50; t <= 5000; t += 50) r.tick(t);
    expect(r.hp).toBeCloseTo(100);
  });

  it("a new burn replaces the running one instead of stacking", () => {
    const r = new Resources(still, 0);
    r.ignite(20, 5000, 0);
    r.tick(2000); // 40 so far
    r.ignite(20, 5000, 2000); // refresh: 5 s from now, still 20/s
    r.tick(7000);
    expect(r.hp).toBe(200 - 40 - 100);
  });

  it("regen keeps running while burning", () => {
    const r = new Resources({ ...still, hpRegenPerSec: 2 }, 0);
    r.takeDamage(50, 0); // room to regen
    r.ignite(20, 5000, 0);
    r.tick(5000);
    expect(r.hp).toBe(150 - 100 + 10); // −100 burn, +2/s × 5 s regen
  });

  it("can knock out, and a KO puts the burn out", () => {
    const r = new Resources({ ...still, maxHp: 60 }, 0);
    r.ignite(20, 5000, 0);
    r.tick(3000);
    expect(r.hp).toBe(0);
    expect(r.knockedOut).toBe(true);
    expect(r.isBurning(3000)).toBe(false);

    r.tick(3000 + KO_RESPAWN_MS); // respawned at full HP
    r.tick(3000 + KO_RESPAWN_MS + 1000);
    expect(r.hp).toBe(60); // the old burn didn't come back
  });

  it("does nothing while knocked out", () => {
    const r = new Resources(still, 0);
    r.takeDamage(200, 0);
    r.ignite(20, 5000, 100);
    expect(r.isBurning(100)).toBe(false);
  });
});

describe("Resources minHp (undying)", () => {
  it("damage and burns stop at 1, and there's no KO", () => {
    const r = new Resources(still, 0);
    r.setMinHp(1);
    expect(r.takeDamage(500, 0)).toEqual({ landed: true, knockedOut: false });
    expect(r.hp).toBe(1);
    expect(r.takeDamage(10, 0).landed).toBe(true); // still "hits" at 1 HP
    r.ignite(20, 5000, 0);
    r.tick(5000);
    expect(r.hp).toBe(1);
    expect(r.knockedOut).toBe(false);
  });

  it("back at 0, the next hit knocks out", () => {
    const r = new Resources(still, 0);
    r.setMinHp(1);
    r.takeDamage(500, 0);
    r.setMinHp(0);
    expect(r.takeDamage(1, 0).knockedOut).toBe(true);
  });
});
