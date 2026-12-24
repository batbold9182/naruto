import { COUNTER_MULTIPLIER } from "../config";
import type { Element, Jutsu } from "../types";
import { beats } from "./beats";

export interface DamageResult {
  damage: number;
  /** The attack countered the target's last element (×COUNTER_MULTIPLIER). */
  counter: boolean;
}

/**
 * damage = power × (counter ? COUNTER_MULTIPLIER : 1), rounded. Guards come after this (server/src/game/Guards.ts).
 * Counter: the attack's element beats the element the target attacked with last (Fire hits ×1.5 after Wind).
 */
export function computeDamage(
  attack: Pick<Jutsu, "power" | "element">,
  targetLastElement: Element | null,
): DamageResult {
  if (attack.power <= 0) return { damage: 0, counter: false };
  const counter = targetLastElement !== null && beats(attack.element, targetLastElement);
  return { damage: Math.round(attack.power * (counter ? COUNTER_MULTIPLIER : 1)), counter };
}

/** Whether a jutsu hurts its target, at once or by burning (false for guards and a fizzled fusion). */
export function dealsDamage(jutsu: Pick<Jutsu, "power" | "burn">): boolean {
  return jutsu.power > 0 || jutsu.burn !== undefined;
}
