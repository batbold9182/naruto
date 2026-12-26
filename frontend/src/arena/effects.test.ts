import { ALL_JUTSUS } from "@naruto/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createGameStore } from "../store/gameStore";
import { clearAssetProbeCache, firstAvailable, isAvailable } from "./assetProbe";
import { MAX_EFFECTS, hitPopupText, type HitEffect } from "./effects";
import { RUSH_GAP, stopShortX } from "./vfx/geometry";
import { fxCandidates } from "./sprites";
import { ELEMENT_COLORS, VFX_BY_EFFECT, resolveVfx } from "./vfx/registry";

describe("resolveVfx", () => {
  it("uses per-effect entries for kunai and shuriken", () => {
    expect(resolveVfx("kunai_throw")).toMatchObject({ motion: "projectile", shape: "kunai", artKey: "kunai" });
    expect(resolveVfx("shuriken_barrage")).toMatchObject({ shape: "shuriken", spin: true, artKey: "shuriken" });
    expect(resolveVfx("rasengan")).toMatchObject({ motion: "rush" });
    expect(resolveVfx("chidori")).toMatchObject({ motion: "rush", trail: "chakra" });
    expect(resolveVfx("raikiri")).toMatchObject({ motion: "rush", color: ELEMENT_COLORS.lightning });
    expect(resolveVfx("chidori").color).not.toBe(ELEMENT_COLORS.lightning); // blue, so it isn't a copy of Raikiri
    expect(resolveVfx("sabaku_kyu")).toMatchObject({ motion: "ground", eruption: "sand" });
    expect(resolveVfx("sabaku_soso")).toMatchObject({ motion: "ground", eruption: "sand" });
    expect(resolveVfx("tsuiga")).toMatchObject({ motion: "ground", eruption: "dogs" });
    expect(resolveVfx("konoha_senpu")).toMatchObject({ motion: "whirlwind", impact: "streaks" });
    expect(resolveVfx("omote_renge")).toMatchObject({ motion: "lotus", impact: "dust" });
  });

  it("defensive jutsus gesture, and get a guard look by kind", () => {
    expect(resolveVfx("substitution")).toMatchObject({ motion: "guard", guard: "dodge" });
    expect(resolveVfx("earth_wall")).toMatchObject({ motion: "guard", guard: "shield", element: "earth" });
    expect(resolveVfx("water_wall")).toMatchObject({ motion: "guard", guard: "shield", element: "water" });
    expect(resolveVfx("clone")).toMatchObject({ motion: "guard", guard: "decoy" });
    expect(resolveVfx("kage_bunshin")).toMatchObject({ motion: "clones", guard: null }); // an attack
  });

  it("each element has its own look", () => {
    expect(resolveVfx("fireball")).toMatchObject({
      motion: "projectile",
      shape: "fireball",
      trail: "embers",
      impact: "burst",
      color: ELEMENT_COLORS.fire,
      artKey: "fireball",
    });
    expect(resolveVfx("wind_blade")).toMatchObject({ motion: "slash", impact: "streaks" });
    expect(resolveVfx("lightning_spear")).toMatchObject({
      motion: "bolt",
      impact: "flash",
      color: ELEMENT_COLORS.lightning,
    });
    expect(resolveVfx("oka_shoten")).toMatchObject({ motion: "shockwave", impact: "blossom", element: "earth" });
    expect(resolveVfx("rasengan")).toMatchObject({
      motion: "rush",
      shape: "spiral",
      trail: "chakra",
      color: ELEMENT_COLORS.none,
    });
    expect(resolveVfx("rasenshuriken")).toMatchObject({ motion: "projectile", shape: "windShuriken" });
  });

  it("signatures and fusions get their own impact", () => {
    expect(resolveVfx("rasenshuriken").impact).toBe("dome");
    expect(resolveVfx("chidori").impact).toBe("arcs");
    expect(resolveVfx("raikiri").impact).toBe("arcs");
    expect(resolveVfx("shock_wave").impact).toBe("arcs");
    expect(resolveVfx("sabaku_soso")).toMatchObject({ impact: "implode", eruption: "sand" });
    expect(resolveVfx("ranjishigami")).toMatchObject({ motion: "hair", impact: "implode", color: 0xf2f2f2 });
    expect(resolveVfx("ice_storm")).toMatchObject({ motion: "volley", shape: "shard", impact: "frost" });
    expect(resolveVfx("fizzle").impact).toBe("steam");
    expect(resolveVfx("ryuka")).toMatchObject({ shape: "fireball", impact: "burst", scale: 1.3 });
    expect(resolveVfx("amaterasu")).toMatchObject({ shape: "fireball", color: 0x1a1020 });
    expect(resolveVfx("tsukuyomi")).toMatchObject({ motion: "genjutsu", impact: "implode", color: 0xc4102c });
    expect(resolveVfx("gamayu_endan")).toMatchObject({ motion: "stream", impact: "burst" });
  });

  it("every signature and fusion has a look of its own", () => {
    const special = ALL_JUTSUS.filter((j) => j.owner || j.signs.length === 0);
    const missing = special.filter((j) => !(j.effect in VFX_BY_EFFECT)).map((j) => j.id);
    expect(missing).toEqual([]);
  });

  it("every look belongs to a jutsu", () => {
    const effects = new Set(ALL_JUTSUS.map((j) => j.effect));
    expect(Object.keys(VFX_BY_EFFECT).filter((effect) => !effects.has(effect))).toEqual([]); // a typo would never show
  });

  it("Lava Burst comes out of the ground instead of flying across", () => {
    expect(resolveVfx("lava_burst")).toMatchObject({ motion: "lava", impact: "burst", element: "fire", scale: 1.4 });
  });

  it("earth shakes harder than a kunai", () => {
    expect(resolveVfx("oka_shoten").shake).toBeGreaterThan(resolveVfx("kunai_throw").shake);
  });

  it("fusions are bigger and shake more than their element default", () => {
    const fused = resolveVfx("firestorm"); // fire fusion result
    expect(fused).toMatchObject({ shape: "fireball", scale: 1.4 });
    expect(fused.shake).toBeGreaterThan(resolveVfx("fireball").shake);
  });

  it("unknown jutsus get the plain orb", () => {
    expect(resolveVfx("nope")).toMatchObject({ motion: "projectile", shape: "orb", artKey: "orb", scale: 1 });
  });

  it("fx art is looked up per art key, private first", () => {
    expect(fxCandidates("kunai")).toEqual(["/art-private/fx/kunai.png", "/art/fx/kunai.png"]);
  });
});

describe("assetProbe", () => {
  afterEach(() => {
    clearAssetProbeCache();
    vi.unstubAllGlobals();
  });

  const respond = (types: Record<string, string>) =>
    vi.fn(async (url: string) => ({
      ok: true,
      headers: { get: () => types[url] ?? "text/html" }, // Vite serves index.html for missing files
    }));

  it("checks the content type, and each URL only once", async () => {
    const fetchMock = respond({ "/a.png": "image/png" });
    vi.stubGlobal("fetch", fetchMock);
    expect(await isAvailable("/a.png", "image/")).toBe(true);
    expect(await isAvailable("/a.png", "image/")).toBe(true);
    expect(await isAvailable("/missing.png", "image/")).toBe(false);
    expect(await isAvailable("/missing.png", "image/")).toBe(false); // negative result cached too
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("firstAvailable returns the first match", async () => {
    vi.stubGlobal("fetch", respond({ "/b.png": "image/png", "/c.png": "image/png" }));
    expect(await firstAvailable(["/a.png", "/b.png", "/c.png"], "image/")).toBe("/b.png");
    expect(await firstAvailable(["/x.png"], "image/")).toBeNull();
  });

  it("network errors count as missing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    expect(await isAvailable("/a.png", "image/")).toBe(false);
  });
});

describe("hitPopupText", () => {
  const hit = (over: Partial<HitEffect>): HitEffect => ({
    kind: "hit",
    jutsuId: "raikiri",
    from: "me",
    damage: 0,
    counter: false,
    absorbed: 0,
    dodged: false,
    shieldBroken: false,
    ...over,
  });

  it("says what happened to the hit", () => {
    expect(hitPopupText(hit({ damage: 75 }))).toBe("−75");
    expect(hitPopupText(hit({ damage: 45, counter: true, absorbed: 30 }))).toBe("−45  counter! · blocked 30");
    expect(hitPopupText(hit({ absorbed: 70 }))).toBe("Blocked 70");
    expect(hitPopupText(hit({ damage: 20, absorbed: 30, shieldBroken: true }))).toBe("−20  blocked 30 · shield broken");
    expect(hitPopupText(hit({ absorbed: 30, shieldBroken: true }))).toBe("Blocked 30 · shield broken");
    expect(hitPopupText(hit({ dodged: true }))).toBe("Dodged!");
  });
});

describe("store effects", () => {
  const fx = {
    kind: "hit" as const,
    jutsuId: "kunai_throw",
    from: "me" as const,
    damage: 15,
    counter: false,
    absorbed: 0,
    dodged: false,
    shieldBroken: false,
  };

  it("adds with unique ids and removes by id", () => {
    const store = createGameStore();
    store.getState().addEffect(fx);
    store.getState().addEffect(fx);
    const [a, b] = store.getState().effects;
    expect(a!.id).not.toBe(b!.id);
    store.getState().removeEffect(a!.id);
    expect(store.getState().effects.map((e) => e.id)).toEqual([b!.id]);
  });

  it("keeps only the newest MAX_EFFECTS", () => {
    const store = createGameStore();
    for (let i = 0; i < MAX_EFFECTS + 3; i++) store.getState().addEffect({ ...fx, damage: i });
    const effects = store.getState().effects;
    expect(effects).toHaveLength(MAX_EFFECTS);
    expect(effects.at(-1)).toMatchObject({ damage: MAX_EFFECTS + 2 });
  });
});

describe("rush stop", () => {
  it("runs right and stops RUSH_GAP short of the target", () => {
    expect(stopShortX(130, 540, 1, RUSH_GAP) - 130).toBe(540 - RUSH_GAP - 130);
  });

  it("runs left for the right-side fighter", () => {
    expect(stopShortX(540, 130, -1, RUSH_GAP) - 540).toBe(130 + RUSH_GAP - 540);
  });

  it("never runs backwards when already close", () => {
    expect(stopShortX(500, 540, 1, RUSH_GAP)).toBe(500);
    expect(stopShortX(160, 130, -1, RUSH_GAP)).toBe(160);
  });
});
