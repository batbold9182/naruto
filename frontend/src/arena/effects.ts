// What the arena has to animate, queued by bindSocket. Which visual a jutsu gets is decided by the scene
// via vfx/registry.ts (resolveVfx), so this stays plain data from the server events.

/** Whose attack it is, from the arena's point of view. */
export type EffectSide = "me" | "opponent";

/** A cast went off: play its motion. An attack reaches the target HIT_DELAY_MS later. */
export interface CastEffect {
  kind: "cast";
  /** The jutsu that was cast (fused jutsu id for fusions). */
  jutsuId: string;
  from: EffectSide;
  /** Fusions: the two jutsus that fused, whose elements merge in the hand. */
  fusedFrom?: readonly [string, string];
}

/** The server says an attack connected: play the impact, hurt and damage number, or the dodge. */
export interface HitEffect {
  kind: "hit";
  jutsuId: string;
  from: EffectSide;
  damage: number;
  counter: boolean;
  /** Damage a wall or clone took. */
  absorbed: number;
  dodged: boolean;
  /** This hit used up a wall. */
  shieldBroken: boolean;
}

export type NewArenaEffect = CastEffect | HitEffect;
export type ArenaEffect = NewArenaEffect & { id: number };

/** Max effects kept at once (older ones drop). */
export const MAX_EFFECTS = 8;

/** The text that pops up over the target: "−45  counter! · blocked 30", "Blocked 40" or "Dodged!". */
export function hitPopupText({ damage, counter, absorbed, dodged, shieldBroken }: HitEffect): string {
  if (dodged) return "Dodged!";
  const broken = shieldBroken && "shield broken";
  if (damage === 0) return [`Blocked ${absorbed}`, broken].filter(Boolean).join(" · ");
  const tags = [counter && "counter!", absorbed > 0 && `blocked ${absorbed}`, broken].filter(Boolean).join(" · ");
  return `−${damage}${tags ? `  ${tags}` : ""}`;
}
