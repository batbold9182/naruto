// What a cast looks like in the arena. Pure data + lookup — no Pixi — so it's testable and easy to tune.
//
// Lookup for a jutsu: its element's defaults, then its own entry (by the jutsu's `effect` key) on top.
// Art: if `art-private/fx/<artKey>.png` (or art/fx/…) exists it replaces the drawn projectile shape.
import { JUTSU_BY_ID, type Element } from "@naruto/shared";

/** How the effect moves. */
export type VfxMotion =
  | "projectile" // a shape flies from the caster to the target
  | "slash" // a few crescent wind blades fly fast
  | "bolt" // an instant zig-zag beam
  | "guard" // a shield bubble around the caster
  | "wall" // a wall rises in front of the caster
  | "clone" // a ghost copy slides out of the caster
  | "substitution" // smoke puff + a log where the caster stood
  | "rush" //rush towards enemy to hit enemy
  | "volley" // throw several objectiles at once to enemy
  | "ground"
  | "wave"
  | "vortex"
  | "shockwave";

/** Drawn projectile shape (used when there's no PNG). */
export type VfxShape =
  | "orb"
  | "kunai"
  | "shuriken"
  | "fireball"
  | "waterball"
  | "rock"
  | "spiral" // swirling chakra sphere (Rasengan)
  | "windShuriken" // big four-bladed wind ring around a spiral core (Rasenshuriken)
  | "shard" // ice crystal (Ice Storm)
  | "sandHand"; // a reaching hand of sand (Gaara)

/** Particles left behind while flying. */
export type VfxTrail = "none" | "embers" | "droplets" | "dust" | "chakra";

/** What happens where it lands. */
export type VfxImpact =
  "spark" | "burst" | "splash" | "dust" | "flash" | "streaks" | "dome" | "frost" | "steam" | "arcs" | "implode";

export type VfxEruption = "sand" | "spikes";

export interface VfxDef {
  /** The jutsu's element (walls pick their look from it). */
  element: Element;
  motion: VfxMotion;
  shape: VfxShape;
  trail: VfxTrail;
  impact: VfxImpact;
  /** Main color (projectile, impact, bubble, wall). */
  color: number;
  /** Highlight color (cores, sparks). */
  accent: number;
  /** Rotate while flying. */
  spin: boolean;
  /** Flight time in ms. What's left of HIT_DELAY_MS is spent charging (see VfxPlayer). */
  travelMs: number;
  /** Screen shake on hit, in scene pixels (0 = none). */
  shake: number;
  /** Size multiplier (fusions are bigger). */
  scale: number;
  /** How long a guard/wall stays up (from the jutsu's guard duration). */
  holdMs: number;
  /** PNG override key: art-private/fx/<artKey>.png. */
  artKey: string;
  /** What a "ground" motion raises under the target. */
  eruption: VfxEruption;
  /** An attack that does no damage (Fizzle): the server sends no hit, so the impact plays on arrival. */
  harmless: boolean;
}

export const ELEMENT_COLORS: Readonly<Record<Element, number>> = {
  fire: 0xff7a1a,
  wind: 0x9fe8c8,
  lightning: 0xffe14d,
  water: 0x3aa0ff,
  earth: 0xa0784a,
  none: 0x3aa0ff,
};

export const ELEMENT_ACCENTS: Readonly<Record<Element, number>> = {
  fire: 0xffe08a,
  wind: 0xffffff,
  lightning: 0xffffff,
  water: 0xd6efff,
  earth: 0x6b4a2a,
  none: 0xbfe0ff,
};

/** Each element's look when a jutsu has no entry of its own. */
export const ELEMENT_VFX: Readonly<Record<Element, Partial<VfxDef>>> = {
  fire: { shape: "fireball", trail: "embers", impact: "burst", travelMs: 420, shake: 4 },
  wind: { motion: "slash", impact: "streaks", travelMs: 260, shake: 2 },
  lightning: { motion: "bolt", impact: "flash", travelMs: 220, shake: 5 },
  water: { shape: "waterball", trail: "droplets", impact: "splash", travelMs: 440, shake: 3 },
  earth: { shape: "rock", spin: true, trail: "dust", impact: "dust", travelMs: 460, shake: 6 },
  none: { shape: "orb", trail: "chakra", impact: "spark", shake: 2 },
};

/** Per-effect entries, keyed by the jutsu's `effect` field (applied on top of the element defaults). */
export const VFX_BY_EFFECT: Readonly<Record<string, Partial<VfxDef>>> = {
  kunai: { shape: "kunai", trail: "none", impact: "spark", travelMs: 340, shake: 1 },
  shuriken: { shape: "shuriken", spin: true, trail: "none", impact: "spark", travelMs: 380, shake: 1 },
  clone: { motion: "clone" },
  kage_bunshin: { motion: "clone" },
  substitution: { motion: "substitution" },
  water_wall: { motion: "wall" },
  earth_wall: { motion: "wall" },
  // Melee signatures: travelMs is how long the run to the target takes.
  rasengan: { motion: "rush", travelMs: 300, shape: "spiral", spin: true },
  rasenshuriken: { motion: "projectile", shape: "windShuriken", spin: true, travelMs: 300, impact: "dome", scale: 1.3 },
  chidori: { motion: "rush", travelMs: 280, impact: "arcs" },
  raikiri: { motion: "rush", travelMs: 260, impact: "arcs" },
  hosenka: { motion: "volley", travelMs: 300 },
  // Itachi: a bigger fireball; Amaterasu's black flames with a purple glow; Tsukuyomi traps the target in red.
  ryuka: { shape: "fireball", trail: "embers", impact: "burst", scale: 1.3, travelMs: 380, shake: 5 },
  amaterasu: {
    shape: "fireball",
    trail: "embers",
    impact: "burst",
    color: 0x1a1020,
    accent: 0x9a30ff,
    travelMs: 260,
    shake: 6,
  },
  tsukuyomi: {
    shape: "orb",
    trail: "chakra",
    impact: "implode",
    color: 0xc4102c,
    accent: 0x2a0608,
    travelMs: 200,
    shake: 3,
  },
  sabaku_kyu: { eruption: "sand", motion: "ground" },
  sabaku_soso: { eruption: "sand", motion: "ground", impact: "implode" },
  tsuiga: { eruption: "spikes", motion: "ground" },
  shock_wave: {
    motion: "wave",
    travelMs: 500,
    impact: "arcs",
    color: ELEMENT_COLORS.water,
    accent: ELEMENT_ACCENTS.water,
  },
  mud_flow: { motion: "wave", travelMs: 500 },
  oka_shoten: { motion: "shockwave", travelMs: 400 },
  firestorm: { motion: "vortex", travelMs: 600 },
  ice_storm: { motion: "volley", shape: "shard", trail: "none", impact: "frost", travelMs: 320 },
  // Fizzle (a failed fusion): a weak puff that turns to steam.
  steam: { shape: "orb", trail: "none", impact: "steam" },
  // Wild Lion's Mane: white hair that wraps and crushes the target.
  ranjishigami: { impact: "implode", color: 0xf2f2f2, accent: 0xb8b8c0, shake: 4 },
  konoha_senpu: { motion: "rush", travelMs: 220, impact: "streaks" },
  omote_renge: { motion: "rush", travelMs: 260, impact: "dust", shake: 8 },
};

/** Fusion results (jutsus without signs) are drawn bigger and hit harder. */
const FUSION_SCALE = 1.4;
const FUSION_EXTRA_SHAKE = 3;

/** The visual for a jutsu (unknown ids get the plain chakra orb). */
export function resolveVfx(jutsuId: string): VfxDef {
  const jutsu = JUTSU_BY_ID.get(jutsuId);
  const element = jutsu?.element ?? "none";
  const base: VfxDef = {
    element,
    motion: jutsu?.guard ? "guard" : "projectile",
    shape: "orb",
    trail: "none",
    impact: "spark",
    color: ELEMENT_COLORS[element],
    accent: ELEMENT_ACCENTS[element],
    spin: false,
    travelMs: 380,
    shake: 2,
    scale: 1,
    holdMs: jutsu?.guard?.durationMs ?? 0,
    artKey: jutsu?.effect ?? "orb",
    harmless: jutsu !== undefined && jutsu.power <= 0 && !jutsu.burn,
    eruption: "spikes", // sand is Gaara-only; his entries set it
  };
  // A defensive jutsu keeps its guard motion even if its element normally attacks (e.g. wind's slash).
  const elementDefaults = { ...ELEMENT_VFX[element] };
  if (jutsu?.guard) delete elementDefaults.motion;
  const own = jutsu ? VFX_BY_EFFECT[jutsu.effect] : undefined;
  const def: VfxDef = { ...base, ...elementDefaults, ...own };

  if (jutsu && jutsu.signs.length === 0) {
    def.scale = FUSION_SCALE;
    def.shake += FUSION_EXTRA_SHAKE;
  }
  return def;
}
