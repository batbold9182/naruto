import { BEATS } from "../data";
import type { Element } from "../types";

/** True if `attacker` counters `defender` in the element cycle. */
export function beats(attacker: Element, defender: Element): boolean {
  return attacker !== "none" && BEATS[attacker] === defender;
}
