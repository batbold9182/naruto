import { describe, expect, it } from "vitest";
import { CHARACTER_BY_ID, JUTSU_BY_ID, type Character, type Jutsu } from "../index";
import { fusionChakra, secondCastCost } from "./fusionCost";

const char = (id: string) => CHARACTER_BY_ID.get(id) as Character;
const jutsu = (id: string) => JUTSU_BY_ID.get(id) as Jutsu;
const refillsIn = (seconds: number) => ({ maxChakra: 100, chakraRegenPerSec: 100 / seconds });

describe("fusionChakra", () => {
  it("is 85% of max chakra for fast regen, down to 70% for slow regen", () => {
    expect(fusionChakra(refillsIn(4))).toBe(85);
    expect(fusionChakra(refillsIn(8))).toBe(85);
    expect(fusionChakra(refillsIn(10))).toBe(80);
    expect(fusionChakra(refillsIn(14))).toBe(70);
    expect(fusionChakra(refillsIn(40))).toBe(70);
    expect(fusionChakra({ maxChakra: 100, chakraRegenPerSec: 0 })).toBe(70);
  });

  it("the characters that can fuse", () => {
    const totals = ["sakura", "kakashi", "itachi", "jiraiya"].map((id) => fusionChakra(char(id)));
    expect(totals).toEqual([76, 57, 68, 77]);
  });
});

describe("secondCastCost", () => {
  it("is what's left of the total after the first jutsu", () => {
    expect(secondCastCost(char("kakashi"), jutsu("earth_wall"), jutsu("lightning_spear"))).toBe(57 - 20);
  });

  it("is never less than the second jutsu's own price", () => {
    expect(secondCastCost(char("kakashi"), jutsu("fireball"), jutsu("wind_blade"))).toBe(20); // not 57 - 40
  });
});
