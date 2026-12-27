// The lessons read their numbers from the game data; these check that what they say is what the game does.
import {
  ACADEMY,
  ELEMENTS,
  FUSIONS,
  JUTSU_BY_ID,
  computeDamage,
  jutsusFor,
  type Character,
  type Element,
} from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { elementRows, fusionRows, fusionShare, guardRows, signKeys } from "./facts";
import { LESSONS, isLessonDone, lessonOf } from "./lessons";

describe("lessons", () => {
  it("have unique ids", () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  });

  it("every practice fight belongs to one lesson", () => {
    const practice = LESSONS.flatMap((l) => l.practice ?? []);
    expect(practice.sort()).toEqual(ACADEMY.stages.map((s) => s.id).sort());
    for (const lesson of LESSONS) if (lesson.practice) expect(lessonOf(lesson.practice)).toBe(lesson);
    expect(lessonOf("ch1-1")).toBeUndefined();
  });
});

describe("isLessonDone", () => {
  const signs = LESSONS.find((l) => l.id === "signs")!;
  const energy = LESSONS.find((l) => l.id === "energy")!;

  it("a lesson with a practice fight is done when it's won, not when it's read", () => {
    expect(isLessonDone(signs, [], ["signs"])).toBe(false);
    expect(isLessonDone(signs, [signs.practice!], [])).toBe(true);
  });

  it("a lesson without one is done when it's read", () => {
    expect(isLessonDone(energy, [], [])).toBe(false);
    expect(isLessonDone(energy, [], ["energy"])).toBe(true);
  });

  it("every lesson can be done", () => {
    const cleared = ACADEMY.stages.map((s) => s.id);
    const read = LESSONS.map((l) => l.id);
    expect(LESSONS.filter((l) => !isLessonDone(l, cleared, read))).toEqual([]);
  });
});

describe("facts", () => {
  it("signKeys: each sign with the key that makes it", () => {
    expect(signKeys(JUTSU_BY_ID.get("kunai_throw")!)).toEqual([
      { sign: "tiger", key: "3" },
      { sign: "boar", key: "=" },
    ]);
  });

  it("the wheel has every element once, and agrees with the damage rule", () => {
    const rows = elementRows();
    expect(rows.map((r) => r.element).sort()).toEqual(ELEMENTS.filter((e) => e !== "none").sort());
    const counters = (attack: Element, target: Element) =>
      computeDamage({ power: 40, element: attack }, target).counter;
    for (const { element, beats, losesTo } of rows) {
      expect(counters(element, beats), `${element} beats ${beats}`).toBe(true);
      expect(counters(losesTo, element), `${losesTo} beats ${element}`).toBe(true);
    }
  });

  it("the wheel is listed in order: each element beats the next one", () => {
    const rows = elementRows();
    rows.forEach((row, i) => expect(row.beats).toBe(rows[(i + 1) % rows.length]!.element));
  });

  it("fusions: every pair, strongest first, with who can make it", () => {
    const rows = fusionRows();
    expect(rows).toHaveLength(FUSIONS.length);
    expect(rows[0]).toMatchObject({ name: "Firestorm", power: 150 });
    expect(rows.at(-1)).toMatchObject({ name: "Fizzle", power: 0 });
    const elementsOf = (c: Character) => jutsusFor(c).map((j) => j.element);
    for (const { a, b, who } of rows)
      for (const c of who) expect(elementsOf(c), c.name).toEqual(expect.arrayContaining([a, b]));
    expect(rows.find((r) => r.name === "Mud Flow")!.who.map((c) => c.id)).toContain("sakura");
  });

  it("fusionShare: the share of full chakra a fusion takes, over the characters who can fuse", () => {
    const { min, max } = fusionShare();
    expect(min).toBeGreaterThanOrEqual(70);
    expect(max).toBeLessThanOrEqual(85);
    expect(min).toBeLessThan(max);
  });

  it("guards: every castable guard, with what it stops", () => {
    const rows = guardRows();
    expect(rows.map((r) => r.jutsu.id).sort()).toEqual(["clone", "earth_wall", "substitution", "water_wall"]);
    const text = (id: string) => rows.find((r) => r.jutsu.id === id)!.stops;
    expect(text("substitution")).toBe("One hit of any size. Your next attack is 25% stronger");
    expect(text("clone")).toBe("Up to 30 damage of one hit");
    expect(text("earth_wall")).toBe("Up to 70 damage");
    expect(text("water_wall")).toBe("Up to 50 damage (100 against fire)");
  });
});
