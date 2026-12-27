import {
  CHARACTER_BY_ID,
  ALL_JUTSUS,
  FUSION_WINDOW_MS,
  JUTSU_BY_ID,
  KO_RESPAWN_MS,
  MIN_SIGN_INTERVAL_MS,
  SEQUENCE_TIMEOUT_MS,
} from "@naruto/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { Player } from "./Player";

const T0 = 1_000_000;
const STEP = 100; // ms between signs — above MIN_SIGN_INTERVAL_MS

const stats = (id: string) => {
  const c = CHARACTER_BY_ID.get(id);
  if (!c) throw new Error(`missing character ${id}`);
  return c;
};

/** Small harness: a player with a controllable clock. */
function setup(characterId?: string) {
  const p = new Player("p1");
  let now = T0;
  if (characterId) p.selectCharacter(characterId, now);

  return {
    p,
    get now() {
      return now;
    },
    advance(ms: number) {
      now += ms;
    },
    /** Make the jutsu's signs (STEP apart), then request the cast. */
    cast(jutsuId: string) {
      const j = JUTSU_BY_ID.get(jutsuId);
      if (!j) throw new Error(`missing jutsu ${jutsuId}`);
      for (const s of j.signs) {
        p.addSign(s, now);
        now += STEP;
      }
      return p.cast(jutsuId, now);
    },
    snap() {
      return p.snapshot(now);
    },
  };
}

describe("character selection", () => {
  it("rejects casts before a character is picked", () => {
    const g = setup();
    expect(g.cast("clone")).toEqual({ ok: false, reason: "no character selected" });
  });

  it("rejects unknown characters", () => {
    const g = setup();
    expect(g.p.selectCharacter("madara", g.now)).toEqual({ ok: false, reason: "unknown character" });
    expect(g.p.characterId).toBeNull();
  });

  it("starts at full HP and chakra", () => {
    const g = setup("sasuke");
    const s = stats("sasuke");
    expect(g.snap()).toEqual({
      characterId: "sasuke",
      hp: s.maxHp,
      maxHp: s.maxHp,
      chakra: s.maxChakra,
      maxChakra: s.maxChakra,
      knockedOut: false,
      burning: false,
      guards: [],
      lastElement: null,
    });
  });

  it("switching character resets HP, chakra and cooldowns", () => {
    const g = setup("sasuke");
    g.cast("fireball");
    g.p.takeDamage(50, g.now);
    g.p.selectCharacter("sasuke", g.now);
    expect(g.snap().hp).toBe(stats("sasuke").maxHp);
    expect(g.snap().chakra).toBe(stats("sasuke").maxChakra);
    expect(g.cast("fireball").ok).toBe(true); // cooldown cleared
  });
});

describe("signs", () => {
  it("rejects signs faster than a human can make them", () => {
    const g = setup("naruto");
    expect(g.p.addSign("rat", g.now)).toEqual({ ok: true });
    expect(g.p.addSign("ox", g.now + MIN_SIGN_INTERVAL_MS - 1)).toEqual({ ok: false, reason: "too fast" });
  });

  it("drops the sequence after the timeout", () => {
    const g = setup("naruto");
    g.p.addSign("ram", g.now);
    g.p.addSign("snake", g.now + STEP);
    // pause too long before the last sign → buffer resets, clone no longer matches
    g.p.addSign("tiger", g.now + STEP + SEQUENCE_TIMEOUT_MS + 1);
    expect(g.p.cast("clone", g.now + STEP + SEQUENCE_TIMEOUT_MS + 2)).toEqual({
      ok: false,
      reason: "signs do not match",
    });
  });
});

describe("casting", () => {
  let g: ReturnType<typeof setup>;
  beforeEach(() => {
    g = setup("naruto");
  });

  it("casts a jutsu the character can use and spends chakra", () => {
    const r = g.cast("wind_blade");
    expect(r.ok && r.jutsu.id).toBe("wind_blade");
    // already full before casting, so regen during signing is capped away
    expect(g.snap().chakra).toBe(stats("naruto").maxChakra - JUTSU_BY_ID.get("wind_blade")!.chakraCost);
  });

  it("rejects an element the character lacks", () => {
    expect(g.cast("fireball")).toEqual({ ok: false, reason: "Naruto Uzumaki lacks fire chakra" });
  });

  it("rejects another character's signature jutsu", () => {
    expect(g.cast("chidori")).toEqual({ ok: false, reason: "signature jutsu of another character" });
  });

  it("rejects unknown and fusion-only jutsus", () => {
    expect(g.p.cast("nope", g.now)).toEqual({ ok: false, reason: "unknown jutsu" });
    expect(g.p.cast("firestorm", g.now)).toEqual({ ok: false, reason: "unknown jutsu" });
  });

  it("rejects when the signs don't match", () => {
    g.p.addSign("rat", g.now);
    expect(g.p.cast("clone", g.now + STEP)).toEqual({ ok: false, reason: "signs do not match" });
  });

  it("enforces cooldowns", () => {
    expect(g.cast("rasengan").ok).toBe(true);
    expect(g.cast("rasengan")).toEqual({ ok: false, reason: "on cooldown" });
    g.advance(JUTSU_BY_ID.get("rasengan")!.cooldownMs);
    expect(g.cast("rasengan").ok).toBe(true);
  });

  it("rejects when chakra runs out", () => {
    const g2 = setup("kakashi"); // 80 chakra, 8/s regen
    expect(g2.cast("raikiri").ok).toBe(true); // -45 → 35 (+ regen while signing)
    expect(g2.cast("tsuiga").ok).toBe(true); // -35 → a few left
    expect(g2.cast("fireball")).toEqual({ ok: false, reason: "not enough chakra" }); // needs 30
  });
});

describe("fusion", () => {
  it("two casts within the window fuse", () => {
    const g = setup("sasuke");
    g.cast("hosenka"); // fire
    const r = g.cast("chidori"); // lightning — fire+lightning has no fusion
    expect(r.ok && r.jutsu.id).toBe("chidori");

    const k = setup("kakashi");
    k.cast("fireball");
    const fused = k.cast("wind_blade");
    expect(fused.ok && fused.jutsu.id).toBe("firestorm");
    expect(fused.ok && fused.fusedFrom).toEqual(["fireball", "wind_blade"]);
  });

  /** Kakashi casts Fireball, then weaves `signs` starting `delay` ms later, one every `step` ms, and casts Wind Blade. */
  function windAfterFire(delay: number, step: number, signs = JUTSU_BY_ID.get("wind_blade")!.signs) {
    const k = setup("kakashi");
    k.cast("fireball");
    let t = k.now + delay;
    for (const [i, sign] of signs.entries()) {
      if (i > 0) t += step;
      expect(k.p.addSign(sign, t)).toEqual({ ok: true });
    }
    const r = k.p.cast("wind_blade", t);
    return r.ok ? r.jutsu.id : r.reason;
  }

  it("starting the second jutsu in time fuses, however slowly it's finished (webcam speed)", () => {
    expect(windAfterFire(400, 400)).toBe("firestorm"); // done 1.6 s after the first cast
    expect(windAfterFire(FUSION_WINDOW_MS, SEQUENCE_TIMEOUT_MS)).toBe("firestorm"); // as slow as allowed
  });

  it("starting too late doesn't fuse, however fast it's finished", () => {
    expect(windAfterFire(FUSION_WINDOW_MS + 1, MIN_SIGN_INTERVAL_MS)).toBe("wind_blade");
  });

  it("a leftover wrong sign before the jutsu isn't its start", () => {
    const signs = ["rat", ...JUTSU_BY_ID.get("wind_blade")!.signs] as const;
    // the wrong sign is in time, but the jutsu's own first sign comes too late
    expect(windAfterFire(FUSION_WINDOW_MS - 100, 400, signs)).toBe("wind_blade");
    expect(windAfterFire(400, 400, signs)).toBe("firestorm");
  });

  it("the two casts together cost the character's fusion chakra", () => {
    const k = setup("kakashi"); // 57 in total
    k.cast("earth_wall"); // 20
    const before = k.snap().chakra;
    const fused = k.cast("fireball"); // its own price (40) is more than the 37 that are left
    expect(fused.ok && fused.jutsu.id).toBe("lava_burst");
    expect(before + 6 * 0.6 - k.snap().chakra).toBeCloseTo(40, -0.5);

    const s = setup("sakura"); // 76 in total
    s.cast("earth_wall"); // 20
    const left = s.snap().chakra;
    expect(s.cast("water_wall")).toMatchObject({ ok: true, fusedFrom: ["earth_wall", "water_wall"] });
    expect(left + 11 * 0.4 - s.snap().chakra).toBeCloseTo(56, -0.5); // not 20
  });

  it("without the chakra for a fusion, the second jutsu is cast normally at its own price", () => {
    const k = setup("kakashi");
    k.cast("raikiri");
    k.cast("kunai_throw"); // no element, so Raikiri doesn't fuse with the next one
    k.cast("water_wall");
    const before = k.snap().chakra; // about 24: enough for Wind Blade (20), not for the fusion (37)
    const r = k.cast("wind_blade");
    expect(r).toMatchObject({ ok: true, jutsu: { id: "wind_blade" }, tooLittleToFuse: true });
    expect(r.ok && r.fusedFrom).toBeUndefined();
    expect(before + 6 * 0.4 - k.snap().chakra).toBeCloseTo(20, -0.5);
  });

  it("a fizzle costs nothing extra", () => {
    const k = setup("kakashi");
    k.cast("water_wall");
    const before = k.snap().chakra;
    const r = k.cast("fireball");
    expect(r.ok && r.jutsu.id).toBe("fizzle");
    expect(before + 6 * 0.6 - k.snap().chakra).toBeCloseTo(40, -0.5);
  });

  it("a fused jutsu doesn't chain into another fusion", () => {
    const k = setup("kakashi");
    k.cast("water_wall");
    const fused = k.cast("earth_wall"); // water + earth → mud flow
    expect(fused.ok && fused.jutsu.id).toBe("mud_flow");
    // Still inside the window, but the fusion consumed the previous cast:
    const next = k.cast("lightning_spear");
    expect(next.ok && next.jutsu.id).toBe("lightning_spear");
  });
});

describe("guards", () => {
  it("casting a guard raises it, and it shows in the snapshot until it runs out", () => {
    const k = setup("kakashi");
    k.cast("earth_wall");
    expect(k.snap().guards).toEqual(["earth_wall"]);
    k.advance(5000);
    expect(k.snap().guards).toEqual([]);
  });

  it("casting a wall doesn't open you to a counter, but can still start a fusion", () => {
    const k = setup("kakashi");
    k.cast("wind_blade");
    k.advance(FUSION_WINDOW_MS + 1);
    k.cast("earth_wall");
    expect(k.p.lastElement).toBe("wind"); // not earth
    const fused = k.cast("fireball");
    expect(fused.ok && fused.jutsu.id).toBe("lava_burst");
    expect(k.p.lastElement).toBe("fire");
  });

  it("a knockout, even by a burn, takes guards and a stored dodge bonus away", () => {
    const k = setup("kakashi");
    k.cast("clone"); // waits 8 s: longer than the knockout
    k.p.boostNextAttack();
    k.p.takeDamage(stats("kakashi").maxHp - 1, k.now);
    k.p.ignite(20, 1000, k.now);
    k.advance(500);
    expect(k.snap()).toMatchObject({ knockedOut: true, guards: [] });
    k.advance(KO_RESPAWN_MS);
    expect(k.snap()).toMatchObject({ knockedOut: false, guards: [] });
    const r = k.cast("wind_blade");
    expect(r.ok && r.boosted).toBeUndefined();
  });

  it("casting a weaker guard reports the stronger one that stays", () => {
    const k = setup("kakashi");
    k.cast("earth_wall");
    expect(k.cast("clone")).toMatchObject({ ok: true, guardKept: "earth_wall" });
    k.advance(5000);
    const r = k.cast("kunai_throw");
    expect(r.ok && r.guardKept).toBeUndefined();
  });

  it("a fusion replaces the second jutsu, so its wall doesn't go up; the first wall stays", () => {
    const k = setup("kakashi");
    k.cast("water_wall");
    expect(k.cast("earth_wall")).toMatchObject({ ok: true, jutsu: { id: "mud_flow" } });
    expect(k.snap().guards).toEqual(["water_wall"]);

    const s = setup("sakura");
    s.cast("earth_wall");
    const fused = s.cast("water_wall");
    expect(s.snap().guards).toEqual(["earth_wall"]);
    expect(fused.ok && fused.guardKept).toBeUndefined(); // Mud Flow did have an effect
  });

  it("an attack that fuses with a wall leaves no wall, and neither does a fizzle", () => {
    const k = setup("kakashi");
    k.cast("fireball");
    expect(k.cast("earth_wall")).toMatchObject({ ok: true, jutsu: { id: "lava_burst" } });
    expect(k.snap().guards).toEqual([]);

    const i = setup("itachi");
    i.cast("fireball");
    expect(i.cast("water_wall")).toMatchObject({ ok: true, jutsu: { id: "fizzle" } });
    expect(i.snap().guards).toEqual([]);
  });

  it("started too late to fuse, the second wall goes up as usual", () => {
    const k = setup("kakashi");
    k.cast("water_wall");
    k.advance(FUSION_WINDOW_MS + 1);
    expect(k.cast("earth_wall")).toMatchObject({ ok: true, jutsu: { id: "earth_wall" } });
    expect(k.snap().guards).toEqual(["earth_wall"]);
  });

  it("guards last shorter than their cooldown, so nobody is protected all the time", () => {
    for (const j of ALL_JUTSUS) if (j.guard) expect(j.cooldownMs, j.id).toBeGreaterThan(j.guard.durationMs);
  });
});

describe("HP, regen and knockout", () => {
  it("takes damage and regenerates HP over time", () => {
    const g = setup("sasuke");
    const s = stats("sasuke");
    g.p.takeDamage(30, g.now);
    expect(g.snap().hp).toBe(s.maxHp - 30);
    g.advance(5000);
    expect(g.snap().hp).toBe(Math.ceil(s.maxHp - 30 + 5 * s.hpRegenPerSec));
  });

  it("regenerates chakra over time, capped at max", () => {
    const g = setup("naruto");
    const s = stats("naruto");
    g.cast("rasengan");
    const after = g.snap().chakra;
    g.advance(1000);
    expect(g.snap().chakra).toBe(Math.min(s.maxChakra, Math.floor(after + s.chakraRegenPerSec)));
    g.advance(60_000);
    expect(g.snap().chakra).toBe(s.maxChakra);
  });

  it("ignores damage without a character or with non-positive amounts", () => {
    expect(setup().p.takeDamage(10, T0)).toBe(false);
    expect(setup("gaara").p.takeDamage(0, T0)).toBe(false);
  });

  it("knocks out at 0 HP: no signs, no casts, no extra hits", () => {
    const g = setup("sasuke");
    g.p.takeDamage(999, g.now);
    expect(g.snap()).toMatchObject({ hp: 0, knockedOut: true });
    expect(g.p.addSign("rat", g.now)).toEqual({ ok: false, reason: "knocked out" });
    expect(g.p.cast("clone", g.now)).toEqual({ ok: false, reason: "knocked out" });
    expect(g.p.takeDamage(10, g.now)).toBe(false);
  });

  it("does not regenerate while knocked out", () => {
    const g = setup("naruto");
    g.p.takeDamage(999, g.now);
    g.advance(KO_RESPAWN_MS - 1);
    expect(g.snap()).toMatchObject({ hp: 0, knockedOut: true });
  });

  it("respawns at full HP and chakra after the KO time", () => {
    const g = setup("sasuke");
    const s = stats("sasuke");
    g.cast("fireball");
    g.p.takeDamage(999, g.now);
    g.advance(KO_RESPAWN_MS);
    expect(g.snap()).toMatchObject({ hp: s.maxHp, chakra: s.maxChakra, knockedOut: false });
    expect(g.cast("clone").ok).toBe(true);
  });
});
