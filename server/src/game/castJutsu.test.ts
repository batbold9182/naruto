import { CHARACTER_BY_ID, FUSION_WINDOW_MS, JUTSU_BY_ID, type Character, type Jutsu } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { checkCast, resolveFusion, type CastContext } from "./castJutsu";

const naruto = CHARACTER_BY_ID.get("naruto") as Character;
const jutsu = (id: string) => JUTSU_BY_ID.get(id) as Jutsu;

const ctx = (over: Partial<CastContext> = {}): CastContext => ({
  character: naruto,
  signs: jutsu("wind_blade").signs,
  isOnCooldown: () => false,
  chakra: 100,
  ...over,
});

describe("checkCast", () => {
  it("passes when everything lines up", () => {
    expect(checkCast("wind_blade", ctx())).toEqual({ ok: true, jutsu: jutsu("wind_blade") });
  });

  it("checks in order: unknown, not allowed, signs, cooldown, chakra", () => {
    expect(checkCast("nope", ctx())).toMatchObject({ reason: "unknown jutsu" });
    expect(checkCast("firestorm", ctx())).toMatchObject({ reason: "unknown jutsu" }); // fusion-only
    expect(checkCast("fireball", ctx({ signs: [] }))).toMatchObject({ reason: "Naruto Uzumaki lacks fire chakra" });
    expect(checkCast("chidori", ctx({ signs: [] }))).toMatchObject({ reason: "signature jutsu of another character" });
    expect(checkCast("wind_blade", ctx({ signs: ["rat"], chakra: 0 }))).toMatchObject({ reason: "signs do not match" });
    expect(checkCast("wind_blade", ctx({ isOnCooldown: () => true, chakra: 0 }))).toMatchObject({
      reason: "on cooldown",
    });
    expect(checkCast("wind_blade", ctx({ chakra: 19 }))).toMatchObject({ reason: "not enough chakra" });
  });

  it("only looks at the end of the sign buffer", () => {
    expect(checkCast("wind_blade", ctx({ signs: ["rat", "ox", ...jutsu("wind_blade").signs] })).ok).toBe(true);
  });
});

describe("resolveFusion", () => {
  const fire = jutsu("fireball");
  const wind = jutsu("wind_blade");

  it("fuses within the window", () => {
    expect(resolveFusion({ jutsu: fire, ts: 0 }, wind, FUSION_WINDOW_MS)).toEqual({
      ok: true,
      jutsu: jutsu("firestorm"),
      fusedFrom: ["fireball", "wind_blade"],
    });
  });

  it("does not fuse outside the window, without a previous cast, or for pairs with no fusion", () => {
    expect(resolveFusion({ jutsu: fire, ts: 0 }, wind, FUSION_WINDOW_MS + 1).jutsu.id).toBe("wind_blade");
    expect(resolveFusion(null, wind, 0).jutsu.id).toBe("wind_blade");
    expect(resolveFusion({ jutsu: jutsu("clone"), ts: 0 }, wind, 10).jutsu.id).toBe("wind_blade");
  });
});
