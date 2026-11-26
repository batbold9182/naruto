import { CASTABLE_JUTSUS } from "../data";
import type { Jutsu, Sign } from "../types";

/**
 * Returns the longest castable jutsu whose sign sequence matches the end of `buffer`.
 * Pass `canUse` to only consider jutsus the current character may cast.
 */
export function matchJutsu(buffer: readonly Sign[], canUse: (jutsu: Jutsu) => boolean = () => true): Jutsu | undefined {
  let best: Jutsu | undefined;
  for (const jutsu of CASTABLE_JUTSUS) {
    if (!canUse(jutsu)) continue;
    const n = jutsu.signs.length;
    if (n === 0 || n > buffer.length) continue;
    const tail = buffer.slice(buffer.length - n);
    if (tail.every((s, i) => s === jutsu.signs[i]) && (!best || n > best.signs.length)) {
      best = jutsu;
    }
  }
  return best;
}
