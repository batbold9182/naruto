// Dev only: cast a jutsu without remembering its signs. Sends the jutsu's real signs one by one, so the
// server checks, chakra, cooldowns and the arena all run exactly as in a real cast.
import { jutsusFor, type Character, type Jutsu, type Sign } from "@naruto/shared";

/** Gap between woven signs: above MIN_SIGN_INTERVAL_MS (80), with room for network jitter. */
export const WEAVE_GAP_MS = 120;

export type Schedule = (fn: () => void, ms: number) => () => void;

const defaultSchedule: Schedule = (fn, ms) => {
  const t = setTimeout(fn, ms);
  return () => clearTimeout(t);
};

/**
 * Send `signs` to `makeSign`: the first one now, the rest WEAVE_GAP_MS apart.
 * Returns a function that cancels the signs not sent yet.
 */
export function weave(
  signs: readonly Sign[],
  makeSign: (sign: Sign) => void,
  schedule: Schedule = defaultSchedule,
): () => void {
  const [first, ...rest] = signs;
  if (first) makeSign(first);
  const cancels = rest.map((sign, i) => schedule(() => makeSign(sign), (i + 1) * WEAVE_GAP_MS));
  return () => cancels.forEach((cancel) => cancel());
}

/** The character's jutsu at `index` (same order as the jutsu list), or undefined. */
export function jutsuAt(character: Character | null, index: number): Jutsu | undefined {
  return character ? jutsusFor(character)[index] : undefined;
}
