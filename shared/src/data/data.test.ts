// Data integrity checks — run these whenever you add or change a jutsu, character or fusion.
import { describe, expect, it } from "vitest";
import {
  ALL_JUTSUS,
  CHARACTERS,
  FUSIONS,
  JUTSU_BY_ID,
  canUseJutsu,
  matchJutsu,
  signatureJutsusOf,
  type Jutsu,
} from "../index";

describe("jutsu data", () => {
  it("has unique ids", () => {
    const ids = ALL_JUTSUS.map((j) => j.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every owner is a real character", () => {
    const characterIds = new Set(CHARACTERS.map((c) => c.id));
    for (const j of ALL_JUTSUS) {
      if (j.owner) expect(characterIds, `${j.id} owner`).toContain(j.owner);
    }
  });

  it("every fusion result is a real jutsu", () => {
    for (const f of FUSIONS) expect(JUTSU_BY_ID.has(f.result), `${f.a}+${f.b}`).toBe(true);
  });

  it("no sequence repeats the same sign twice in a row (lock-in can't repeat)", () => {
    for (const j of ALL_JUTSUS) {
      for (let k = 1; k < j.signs.length; k++) {
        expect(j.signs[k], `${j.id} sign ${k}`).not.toBe(j.signs[k - 1]);
      }
    }
  });
});

describe("character data", () => {
  it("has unique ids", () => {
    const ids = CHARACTERS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every character has positive stats and at least one signature jutsu", () => {
    for (const c of CHARACTERS) {
      expect(c.maxHp, c.id).toBeGreaterThan(0);
      expect(c.maxChakra, c.id).toBeGreaterThan(0);
      expect(c.hpRegenPerSec, c.id).toBeGreaterThanOrEqual(0);
      expect(c.chakraRegenPerSec, c.id).toBeGreaterThanOrEqual(0);
      expect(signatureJutsusOf(c).length, c.id).toBeGreaterThan(0);
    }
  });

  describe.each(CHARACTERS.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    const usable = (j: Jutsu) => canUseJutsu(c, j);
    const castable = ALL_JUTSUS.filter((j) => j.signs.length > 0 && usable(j));

    it.each(castable.map((j) => [j.id, j] as const))("%s is reachable and never fires early", (_jid, j) => {
      expect(matchJutsu(j.signs, usable)?.id).toBe(j.id);
      for (let k = 1; k < j.signs.length; k++) {
        expect(matchJutsu(j.signs.slice(0, k), usable)?.id, `after ${k} signs`).toBeUndefined();
      }
    });
  });
});
