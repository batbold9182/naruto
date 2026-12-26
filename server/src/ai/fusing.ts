import { JUTSU_BY_ID, dealsDamage, findFusion, secondCastCost, type Character, type Jutsu } from "@naruto/shared";
import { resolveFusion, type PreviousCast } from "../game/castJutsu";

/** The jutsu `first` and `second` fuse into. A fizzle doesn't count. */
export function fusedJutsu(first: Jutsu, second: Jutsu): Jutsu | undefined {
  const result = findFusion(first.element, second.element)?.result;
  return result && result !== "fizzle" ? JUTSU_BY_ID.get(result) : undefined;
}

/**
 * What casting `jutsu`, started at `startedAt`, really does after `lastCast`: the fused jutsu if time and chakra allow
 * it, a fizzle if the elements cancel out, else `jutsu` itself.
 */
export function castBecomes(
  character: Character,
  chakra: number,
  lastCast: PreviousCast | null,
  jutsu: Jutsu,
  startedAt: number,
): Jutsu {
  const result = resolveFusion(lastCast, jutsu, startedAt).jutsu;
  // Only a fusion that does damage costs extra.
  if (!lastCast || result === jutsu || !dealsDamage(result)) return result;
  return chakra >= secondCastCost(character, lastCast.jutsu, jutsu) ? result : jutsu;
}
