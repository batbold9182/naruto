import { describe, expect, it } from "vitest";
import {
  ELEMENTS,
  CHARACTER_BY_ID,
  JUTSU_BY_ID,
  SIGN_KEYS,
  SIGN_ROMAJI,
  SIGNS,
  beats,
  beatenBy,
  canUseJutsu,
  findFusion,
  isSign,
  jutsusFor,
  matchJutsu,
  signatureJutsusOf,
  type Character,
  type Jutsu,
} from "../index";

const char = (id: string): Character => {
  const c = CHARACTER_BY_ID.get(id);
  if (!c) throw new Error(`missing character ${id}`);
  return c;
};
const jutsu = (id: string): Jutsu => {
  const j = JUTSU_BY_ID.get(id);
  if (!j) throw new Error(`missing jutsu ${id}`);
  return j;
};

describe("signs", () => {
  it("has 12 signs, each with romaji and a keyboard key", () => {
    expect(SIGNS).toHaveLength(12);
    for (const s of SIGNS) expect(SIGN_ROMAJI[s]).toBeTruthy();
    expect(new Set(Object.values(SIGN_KEYS))).toEqual(new Set(SIGNS));
  });

  it("isSign accepts only known signs", () => {
    expect(isSign("tiger")).toBe(true);
    expect(isSign("tigr")).toBe(false);
    expect(isSign(3)).toBe(false);
  });
});

describe("elements", () => {
  it("follows the counter cycle fire → wind → lightning → earth → water → fire", () => {
    expect(beats("fire", "wind")).toBe(true);
    expect(beats("wind", "lightning")).toBe(true);
    expect(beats("lightning", "earth")).toBe(true);
    expect(beats("earth", "water")).toBe(true);
    expect(beats("water", "fire")).toBe(true);
    expect(beats("wind", "fire")).toBe(false);
    expect(beats("none", "fire")).toBe(false);
  });

  it('beatenBy: the element that counters it (nothing counters "none")', () => {
    for (const element of ELEMENTS) {
      const winner = beatenBy(element);
      if (element === "none") expect(winner).toBeNull();
      else expect(beats(winner!, element), element).toBe(true);
    }
  });
});

describe("matchJutsu", () => {
  it("matches a full sequence", () => {
    expect(matchJutsu(["ram", "snake", "tiger"])?.id).toBe("clone");
  });

  it("matches on the end of the buffer (stray signs before are ignored)", () => {
    expect(matchJutsu(["rat", "ox", "ram", "snake", "tiger"])?.id).toBe("clone");
  });

  it("returns undefined for an incomplete sequence", () => {
    expect(matchJutsu(["snake", "ram", "monkey"])).toBeUndefined();
  });

  it("prefers the longest match", () => {
    // Chidori (ox hare monkey) is a suffix of Lightning Spear (bird ox hare monkey)
    const sasuke = char("sasuke");
    const usable = (j: Jutsu) => canUseJutsu(sasuke, j);
    expect(matchJutsu(["bird", "ox", "hare", "monkey"], usable)?.id).toBe("lightning_spear");
    expect(matchJutsu(["ox", "hare", "monkey"], usable)?.id).toBe("chidori");
  });

  it("respects the canUse filter", () => {
    const naruto = char("naruto");
    expect(matchJutsu(jutsu("fireball").signs, (j) => canUseJutsu(naruto, j))).toBeUndefined();
  });
});

describe("canUseJutsu", () => {
  it("allows element jutsus only with a matching nature", () => {
    expect(canUseJutsu(char("naruto"), jutsu("wind_blade"))).toBe(true);
    expect(canUseJutsu(char("naruto"), jutsu("fireball"))).toBe(false);
    expect(canUseJutsu(char("sasuke"), jutsu("fireball"))).toBe(true);
  });

  it("allows non-elemental jutsus for everyone", () => {
    for (const id of ["naruto", "sasuke", "kakashi", "sakura", "gaara"]) {
      expect(canUseJutsu(char(id), jutsu("clone"))).toBe(true);
    }
  });

  it("locks signature jutsus to their owner, even with the right nature", () => {
    expect(canUseJutsu(char("naruto"), jutsu("rasengan"))).toBe(true);
    expect(canUseJutsu(char("sasuke"), jutsu("rasengan"))).toBe(false);
    // Kakashi has lightning but Chidori is Sasuke's
    expect(canUseJutsu(char("kakashi"), jutsu("chidori"))).toBe(false);
  });

  it("jutsusFor / signatureJutsusOf list the right jutsus", () => {
    const naruto = char("naruto");
    const ids = jutsusFor(naruto).map((j) => j.id);
    expect(ids).toContain("wind_blade");
    expect(ids).toContain("clone");
    expect(ids).toContain("rasengan");
    expect(ids).not.toContain("fireball");
    expect(signatureJutsusOf(naruto).map((j) => j.id)).toEqual(["rasengan", "kage_bunshin", "rasenshuriken"]);
  });
});

describe("findFusion", () => {
  it("is order-independent", () => {
    expect(findFusion("fire", "wind")?.result).toBe("firestorm");
    expect(findFusion("wind", "fire")?.result).toBe("firestorm");
  });

  it("fire + water fizzles", () => {
    expect(findFusion("water", "fire")?.result).toBe("fizzle");
  });

  it("returns undefined for pairs without a fusion", () => {
    expect(findFusion("wind", "earth")).toBeUndefined();
    expect(findFusion("none", "fire")).toBeUndefined();
  });
});
