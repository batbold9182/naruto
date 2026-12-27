import type { Goal, HitLanded } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { Goals } from "./Goals";

const HIT: HitLanded = {
  byPlayerId: "me",
  targetId: "bot",
  jutsuId: "kunai_throw",
  damage: 15,
  hp: 50,
  knockedOut: false,
  counter: false,
  absorbed: 0,
  dodged: false,
  shieldBroken: false,
};
const mine = (over: Partial<HitLanded> = {}): HitLanded => ({ ...HIT, ...over });
const theirs = (over: Partial<HitLanded> = {}): HitLanded => ({ ...HIT, byPlayerId: "bot", targetId: "me", ...over });

const goal = (on: Goal["on"], times = 1): Goal => ({ text: "", times, on, show: [] });

/** What each hit adds to a single goal that never fills up. */
const counts = (on: Goal["on"], hits: HitLanded[]) =>
  hits.map((hit) => {
    const goals = new Goals([goal(on, 99)], "me");
    goals.add([hit]);
    return goals.done[0];
  });

describe("Goals", () => {
  it("hit: your own jutsu with that id, unless they dodge it", () => {
    const hits = [mine(), mine({ jutsuId: "chidori" }), theirs(), mine({ dodged: true, damage: 0 })];
    expect(counts({ kind: "hit", jutsuId: "kunai_throw" }, hits)).toEqual([1, 0, 0, 0]);
  });

  it("counter: any hit of yours with the element bonus", () => {
    expect(counts({ kind: "counter" }, [mine({ counter: true }), mine(), theirs({ counter: true })])).toEqual([
      1, 0, 0,
    ]);
  });

  it("dodge and block: what your guards did to their attack", () => {
    const hits = [theirs({ dodged: true }), theirs({ absorbed: 15, damage: 0 }), theirs(), mine({ dodged: true })];
    expect(counts({ kind: "dodge" }, hits)).toEqual([1, 0, 0, 0]);
    expect(counts({ kind: "block" }, hits)).toEqual([0, 1, 0, 0]);
    expect(counts({ kind: "block" }, [theirs({ absorbed: 30, damage: 10 })])).toEqual([1]); // part of it is enough
  });

  it("each goal stops at its number, and add says whether anything changed", () => {
    const goals = new Goals([goal({ kind: "hit", jutsuId: "kunai_throw" }, 2), goal({ kind: "dodge" })], "me");
    expect(goals.done).toEqual([0, 0]);
    expect(goals.add([mine()])).toBe(true);
    expect(goals.add([theirs()])).toBe(false);
    expect(goals.add([mine(), mine()])).toBe(true);
    expect(goals.add([mine()])).toBe(false); // already full
    expect(goals.done).toEqual([2, 0]);
    expect(goals.complete).toBe(false);
    goals.add([theirs({ dodged: true })]);
    expect(goals.complete).toBe(true);
  });
});
