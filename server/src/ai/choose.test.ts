import { findFusion, type StageAi } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { chooseFusion, chooseJutsu, scoreJutsu, type Situation } from "./choose";
import { botPlayer, jutsu, viewOf } from "../test/botView";

const always = (value: number) => () => value;
const situation = (characterId: string, over: Partial<Situation> = {}): Situation => ({
  self: botPlayer(characterId),
  view: viewOf(),
  now: 0,
  signMs: 500,
  restSigns: 3,
  ...over,
});
const wall = { jutsuId: "earth_wall", left: 70, until: 60_000 };
const dodge = { jutsuId: "substitution", left: null, until: 60_000 };

describe("scoreJutsu", () => {
  const score = (id: string, s: Situation) => scoreJutsu(jutsu(id), s);

  it("is damage for the time it takes: the same damage in fewer signs is better", () => {
    const s = situation("itachi");
    expect(score("tsukuyomi", s)).toBeCloseTo(65 / (4 + 3));
    expect(score("tsukuyomi", { ...s, restSigns: 0 })).toBeCloseTo(65 / 4);
  });

  it("counts a burn as damage, and a counter boosts only its first second", () => {
    const s = situation("itachi");
    expect(score("amaterasu", s)).toBeCloseTo(100 / 7);
    expect(score("amaterasu", { ...s, view: viewOf({ lastElement: "wind" }) })).toBeCloseTo(110 / 7);
  });

  it("prefers counters", () => {
    const s = situation("sasuke");
    expect(score("fireball", { ...s, view: viewOf({ lastElement: "wind" }) })).toBeCloseTo(score("fireball", s) * 1.5);
  });

  it("subtracts what the foe's wall will still absorb, unless it's gone before the hit lands", () => {
    const s = situation("naruto");
    expect(score("rasenshuriken", { ...s, view: viewOf({ guards: [wall] }) })).toBeCloseTo((100 - 70) / 8);
    const almostOver = { ...wall, until: 1000 };
    expect(score("rasenshuriken", { ...s, view: viewOf({ guards: [almostOver] }) })).toBe(score("rasenshuriken", s));
  });

  it("baits a dodge out with something cheap", () => {
    const s = situation("naruto", { view: viewOf({ guards: [dodge] }) });
    expect(score("kunai_throw", s)).toBeGreaterThan(score("rasenshuriken", s));
  });

  it("takes the quickest finish", () => {
    const s = situation("naruto", { view: viewOf({ hp: 10 }) });
    expect(score("kunai_throw", s)).toBeGreaterThan(score("rasenshuriken", s));
  });

  it("counts the fused jutsu if the next one would fuse and there's chakra for it", () => {
    const s = situation("kakashi");
    s.self.cheats.noCooldowns = true;
    for (const [i, sign] of jutsu("fireball").signs.entries()) s.self.addSign(sign, i * 100);
    s.self.cast("fireball", 600);
    expect(score("wind_blade", { ...s, now: 700 })).toBeCloseTo(150 / 7);
    expect(score("wind_blade", { ...s, now: 5000 })).toBeCloseTo(40 / 7); // too late to fuse
  });

  it("knows an attack that would fizzle does nothing", () => {
    const s = situation("kakashi");
    for (const [i, sign] of jutsu("water_wall").signs.entries()) s.self.addSign(sign, i * 100);
    expect(s.self.cast("water_wall", 600).ok).toBe(true);
    expect(score("fireball", { ...s, now: 700 })).toBe(0);
    expect(score("fireball", { ...s, now: 5000 })).toBeGreaterThan(0); // too late to fizzle
  });

  it("sees a wall that would fuse as the attack it becomes, not as a wall", () => {
    const kakashi = botPlayer("kakashi");
    jutsu("fireball").signs.forEach((sign, i) => kakashi.addSign(sign, 100 * (i + 1)));
    kakashi.cast("fireball", 1000);
    const s = situation("kakashi", { self: kakashi, now: 1000 });
    expect(score("water_wall", s)).toBe(0); // a fizzle, and no wall
    expect(score("earth_wall", s)).toBeCloseTo(jutsu("lava_burst").power / (4 + 3));
    expect(score("water_wall", { ...s, now: 2600 })).toBeGreaterThan(0);
  });

  it("wants a wall more when HP is low, and not at all if one is up", () => {
    const s = situation("gaara");
    const healthy = score("earth_wall", s);
    s.self.takeDamage(200, 0);
    expect(score("earth_wall", s)).toBeGreaterThan(healthy);
    s.self.guards.raise(jutsu("earth_wall"), 0);
    expect(score("earth_wall", s)).toBe(0);
  });
});

describe("chooseJutsu", () => {
  const ai: StageAi = { signMs: 500, mistakeChance: 0, smartness: 1 };

  it("a smart choice is the highest score, a random one can be anything it can pay for", () => {
    const s = situation("naruto");
    expect(chooseJutsu(s, ai.smartness, always(0))?.id).toBe("rasenshuriken");
    const picks = new Set(Array.from({ length: 20 }, (_, i) => chooseJutsu(s, 0, always(i / 20))!.id));
    expect(picks.size).toBeGreaterThan(5);
  });

  it("skips jutsus on cooldown or too expensive", () => {
    const s = situation("naruto");
    for (const [i, sign] of jutsu("rasenshuriken").signs.entries()) s.self.addSign(sign, i * 100);
    s.self.cast("rasenshuriken", 500);
    expect(chooseJutsu({ ...s, now: 600 }, 1, always(0))?.id).not.toBe("rasenshuriken");
  });
});

describe("chooseFusion", () => {
  it("finds two jutsus that fuse", () => {
    const pair = chooseFusion(situation("kakashi"))!;
    const fusion = findFusion(pair[0].element, pair[1].element);
    expect(fusion && fusion.result !== "fizzle").toBe(true);
  });

  it("gives up without the elements or the chakra", () => {
    expect(chooseFusion(situation("naruto"))).toBeNull();
    const tired = situation("kakashi");
    for (const [i, sign] of jutsu("raikiri").signs.entries()) tired.self.addSign(sign, i * 100);
    tired.self.cast("raikiri", 400);
    expect(chooseFusion({ ...tired, now: 400, signMs: 100 })).toBeNull();
  });
});
