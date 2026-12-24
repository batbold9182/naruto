// The server sends how much time is left; the client stores when that is on its own clock (performance.now)
// and counts down by itself.
import type { CombatState, Element, GuardState } from "@naruto/shared";

export interface GuardView {
  jutsuId: string;
  /** Damage it can still take (null for a dodge). */
  left: number | null;
  endsAt: number;
}

export interface CombatView {
  /** When each jutsu is ready again, by jutsu id. */
  cooldowns: Readonly<Record<string, number>>;
  guards: readonly GuardView[];
  fusion: { element: Element; endsAt: number } | null;
  boosted: boolean;
}

export const NO_COMBAT: CombatView = { cooldowns: {}, guards: [], fusion: null, boosted: false };

export function toGuardViews(guards: readonly GuardState[], now: number): GuardView[] {
  return guards.map(({ jutsuId, left, msLeft }) => ({ jutsuId, left, endsAt: now + msLeft }));
}

export function toCombatView(state: CombatState, now: number): CombatView {
  return {
    cooldowns: Object.fromEntries(Object.entries(state.cooldowns).map(([id, msLeft]) => [id, now + msLeft])),
    guards: toGuardViews(state.guards, now),
    fusion: state.fusion && { element: state.fusion.element, endsAt: now + state.fusion.msLeft },
    boosted: state.boosted,
  };
}
