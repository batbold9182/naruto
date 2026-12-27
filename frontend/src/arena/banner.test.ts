import { ALL_JUTSUS, FUSED_JUTSUS, dealsDamage } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { bannerFor } from "./banner";
import { ELEMENT_COLORS } from "./vfx/registry";

describe("bannerFor", () => {
  it("every fusion shows its name, with English under it", () => {
    expect(bannerFor("firestorm")).toEqual({
      title: "Katon: Hi no Arashi",
      subtitle: "Firestorm",
      color: ELEMENT_COLORS.fire,
      small: false,
    });
    for (const jutsu of FUSED_JUTSUS.filter(dealsDamage)) expect(bannerFor(jutsu.id)?.small, jutsu.id).toBe(false);
  });

  it("a failed fusion gets a small one", () => {
    expect(bannerFor("fizzle")).toMatchObject({ title: "Fizzle…", subtitle: "", small: true });
  });

  it("big signatures get one too, counting what they burn", () => {
    const signatures = ALL_JUTSUS.filter((j) => j.owner && bannerFor(j.id)).map((j) => j.id);
    expect(signatures.sort()).toEqual([
      "amaterasu",
      "gamayu_endan",
      "hosenka",
      "omote_renge",
      "rasenshuriken",
      "ryuka",
      "sabaku_soso",
      "tsuiga",
    ]);
  });

  it("doesn't repeat a name that's the same in English", () => {
    expect(bannerFor("amaterasu")).toMatchObject({ title: "Amaterasu", subtitle: "" });
  });

  it("uses the highlight color when the main one is too dark to see", () => {
    expect(bannerFor("amaterasu")?.color).toBe(0x9a30ff);
  });

  it("ordinary and unknown jutsus get none", () => {
    for (const id of ["kunai_throw", "fireball", "earth_wall", "rasengan", "nope"])
      expect(bannerFor(id), id).toBeNull();
  });
});
