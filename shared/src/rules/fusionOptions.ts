import { JUTSU_BY_ID } from "../data";
import type { Character, Element, Jutsu } from "../types";
import { jutsusFor } from "./canUseJutsu";
import { findFusion } from "./findFusion";

export interface FusionOption {
  /** Cast a jutsu of this element… */
  element: Element;
  /** …to get this fused jutsu. */
  jutsu: Jutsu;
}

/** What `character` can fuse a cast of `element` into. Leaves out the fizzle: it's a mistake, not an option. */
export function fusionOptions(character: Character, element: Element): FusionOption[] {
  const elements = new Set(jutsusFor(character).map((j) => j.element));
  return [...elements].flatMap((other) => {
    const result = findFusion(element, other)?.result;
    const jutsu = result && result !== "fizzle" ? JUTSU_BY_ID.get(result) : undefined;
    return jutsu ? [{ element: other, jutsu }] : [];
  });
}
