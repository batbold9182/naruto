import { JUTSU_BY_ID } from "../data";
import type { Character, Element, Jutsu } from "../types";
import { jutsusFor } from "./canUseJutsu";
import { findFusion } from "./findFusion";
import { secondCastCost } from "./fusionCost";

export interface FusionOption {
  /** Cast a jutsu of this element… */
  element: Element;
  /** …to get this fused jutsu. */
  jutsu: Jutsu;
  /** The least chakra that takes (with the cheapest jutsu of that element). */
  chakraCost: number;
}

/** What `character` can fuse the jutsu they just cast into. Leaves out the fizzle: it's a mistake, not an option. */
export function fusionOptions(character: Character, first: Jutsu): FusionOption[] {
  const options = new Map<Element, FusionOption>();
  for (const second of jutsusFor(character)) {
    const { element } = second;
    const result = findFusion(first.element, element)?.result;
    const jutsu = result && result !== "fizzle" ? JUTSU_BY_ID.get(result) : undefined;
    if (!jutsu) continue;
    const chakraCost = secondCastCost(character, first, second);
    if (chakraCost < (options.get(element)?.chakraCost ?? Infinity))
      options.set(element, { element, jutsu, chakraCost });
  }
  return [...options.values()];
}
