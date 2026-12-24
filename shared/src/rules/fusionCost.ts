import type { Character, Jutsu } from "../types";

/**
 * Chakra a fusion takes in total (both casts together): a share of max chakra. Fast regen means a higher share:
 * 85% if an empty bar refills within 8 s, down to 70% at 14 s or more.
 */
export function fusionChakra(character: Pick<Character, "maxChakra" | "chakraRegenPerSec">): number {
  const { maxChakra, chakraRegenPerSec } = character;
  const refillSec = chakraRegenPerSec > 0 ? maxChakra / chakraRegenPerSec : Infinity;
  const percent = Math.min(85, Math.max(70, 85 - (refillSec - 8) * 2.5));
  return Math.round((maxChakra * percent) / 100);
}

/** What `second` costs if it fuses with `first`: the rest of the total, but never less than its own price. */
export function secondCastCost(character: Character, first: Jutsu, second: Jutsu): number {
  return Math.max(second.chakraCost, fusionChakra(character) - first.chakraCost);
}
