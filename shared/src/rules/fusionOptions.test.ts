import { describe, expect, it } from "vitest";
import { CHARACTER_BY_ID } from "../data";
import { fusionOptions } from "./fusionOptions";

const options = (characterId: string, element: Parameters<typeof fusionOptions>[1]) =>
  fusionOptions(CHARACTER_BY_ID.get(characterId)!, element).map((o) => `${o.element}:${o.jutsu.id}`);

describe("fusionOptions", () => {
  it("lists what the character can still turn their last element into, without the fizzle", () => {
    expect(options("kakashi", "fire").sort()).toEqual(["earth:lava_burst", "wind:firestorm"]);
    expect(options("sakura", "earth")).toEqual(["water:mud_flow"]);
  });

  it("is empty if the character has no matching element", () => {
    expect(options("sasuke", "fire")).toEqual([]);
    expect(options("kakashi", "none")).toEqual([]);
  });
});
