// Which casts show their name across the top of the arena, and what it says. Drawn by pixi/NameBanner.ts.
import { JUTSU_BY_ID, dealsDamage } from "@naruto/shared";
import { resolveVfx } from "./vfx/registry";

export interface Banner {
  /** The name in Japanese (romaji). */
  title: string;
  /** The English name, or "" if it's the same. */
  subtitle: string;
  color: number;
  /** A failed fusion: small and gray. */
  small: boolean;
}

/** Signatures that do at least this much damage (with what they burn) show their name. */
const BIG_DAMAGE = 70;
const FIZZLE_GRAY = 0xa89a8c;
/** Colors darker than this (0–255) can't be seen on the banner. */
const TOO_DARK = 60;

/** The banner for a cast: fusions and big signatures have one. */
export function bannerFor(jutsuId: string): Banner | null {
  const jutsu = JUTSU_BY_ID.get(jutsuId);
  if (!jutsu) return null;
  const isFusion = jutsu.signs.length === 0;
  if (isFusion && !dealsDamage(jutsu)) {
    return { title: `${jutsu.name}…`, subtitle: "", color: FIZZLE_GRAY, small: true };
  }
  const burned = jutsu.burn ? (jutsu.burn.damagePerSec * jutsu.burn.durationMs) / 1000 : 0;
  const isBigSignature = jutsu.owner !== undefined && jutsu.power + burned >= BIG_DAMAGE;
  if (!isFusion && !isBigSignature) return null;

  const { color, accent } = resolveVfx(jutsuId);
  return {
    title: jutsu.romaji,
    subtitle: jutsu.name === jutsu.romaji ? "" : jutsu.name,
    color: brightness(color) < TOO_DARK ? accent : color,
    small: false,
  };
}

/** How bright a color looks, 0–255. */
function brightness(color: number): number {
  return 0.3 * (color >> 16) + 0.59 * ((color >> 8) & 0xff) + 0.11 * (color & 0xff);
}
