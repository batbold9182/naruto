import { BEATS, ELEMENTS } from "../data";
import type { Element } from "../types";

/** True if `attacker` counters `defender` in the element cycle. */
export function beats(attacker: Element, defender: Element): boolean {
  return attacker !== "none" && BEATS[attacker] === defender;
}

/** The element that counters `element` (null for "none": it has no weakness). */
export function beatenBy(element: Element): Element | null {
  return ELEMENTS.find((e) => beats(e, element)) ?? null;
}
