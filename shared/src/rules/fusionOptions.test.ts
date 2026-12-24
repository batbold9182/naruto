import { describe, expect, it } from "vitest";
import { CHARACTER_BY_ID, JUTSU_BY_ID, type Character, type Jutsu } from "../index";
import { fusionOptions } from "./fusionOptions";

const options = (characterId: string, firstId: string) =>
  fusionOptions(CHARACTER_BY_ID.get(characterId) as Character, JUTSU_BY_ID.get(firstId) as Jutsu)
    .map((o) => `${o.element}:${o.jutsu.id}:${o.chakraCost}`)
    .sort();

describe("fusionOptions", () => {
  it("lists what the character can still turn their last jutsu into and the least chakra it takes", () => {
    // Kakashi's fusions take 57 chakra, Sakura's 76. No fizzle: that's a mistake, not an option.
    expect(options("kakashi", "fireball")).toEqual(["earth:lava_burst:20", "wind:firestorm:20"]);
    expect(options("sakura", "earth_wall")).toEqual(["water:mud_flow:56"]);
  });

  it("is empty if the character has no matching element", () => {
    expect(options("sasuke", "fireball")).toEqual([]);
    expect(options("kakashi", "clone")).toEqual([]);
  });
});
