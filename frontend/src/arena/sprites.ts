// Where the arena looks for images. Pure (no Pixi), so the lookup order is testable.
// See frontend/public/art-private/README.md for the folder layout and image rules.

export type SpriteState = "idle" | "cast" | "hurt" | "ko" | "run" | "jump";

export const SPRITE_STATES: readonly SpriteState[] = ["idle", "cast", "hurt", "ko", "run", "jump"];

/** Git-ignored test art (checked first). */
export const ART_PRIVATE = "/art-private";
/** Committed, licensed art. */
export const ART_PUBLIC = "/art";

/** Arena backgrounds picked at random, one per file in backgrounds/<name>.png. A stage can name its own instead. */
export const BACKGROUNDS = ["leaf-village", "valley-falls", "rain-village", "ruins"] as const;

/** A random background name for a battle. Pass `rand` to make the pick predictable in tests. */
export function randomBackground(rand: () => number = Math.random): string {
  const i = Math.floor(rand() * BACKGROUNDS.length);
  return BACKGROUNDS[i] ?? "dojo";
}

/**
 * Candidate URLs for one character state, best first:
 * private state → public state → private idle → public idle.
 */
export function spriteCandidates(characterId: string, state: SpriteState): string[] {
  const states: SpriteState[] = state === "idle" ? ["idle"] : [state, "idle"];
  return states.flatMap((s) => [`${ART_PRIVATE}/${characterId}/${s}.png`, `${ART_PUBLIC}/${characterId}/${s}.png`]);
}

/** Candidate URLs for one background: private, then public. */
export function backgroundCandidates(name = "dojo"): string[] {
  return [`${ART_PRIVATE}/backgrounds/${name}.png`, `${ART_PUBLIC}/backgrounds/${name}.png`];
}

/** Picture of a hand sign: private, then public. */
export function signCandidates(sign: string): string[] {
  return [`${ART_PRIVATE}/signs/${sign}.png`, `${ART_PUBLIC}/signs/${sign}.png`];
}

/** Optional effect image for a jutsu's art key (its `effect` field), e.g. fx/kunai.png. */
export function fxCandidates(artKey: string): string[] {
  return [`${ART_PRIVATE}/fx/${artKey}.png`, `${ART_PUBLIC}/fx/${artKey}.png`];
}
