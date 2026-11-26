import { FUSIONS } from "../data";
import type { Element, Fusion } from "../types";

/** Order-independent lookup. */
export function findFusion(x: Element, y: Element): Fusion | undefined {
  return FUSIONS.find((f) => (f.a === x && f.b === y) || (f.a === y && f.b === x));
}
