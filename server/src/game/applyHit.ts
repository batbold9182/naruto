import { computeDamage, type Jutsu, type PlayerSnapshot } from "@naruto/shared";
import type { Player } from "./Player";

/** The first second of a burn lands with the hit; the rest ticks over time. */
const FIRST_BURN_TICK_MS = 1000;

export interface HitOutcome {
  /** False if nothing happened (zero damage, target has no character, or already knocked out). */
  landed: boolean;
  /** HP the target lost: what got past their guards. */
  damage: number;
  /** Damage their guard took. */
  absorbed: number;
  /** The target dodged: no damage and no burn. */
  dodged: boolean;
  /** This hit used up the target's wall. */
  shieldBroken: boolean;
  /** The attack countered the target's last element. */
  counter: boolean;
  /** Target state after the hit. */
  after: PlayerSnapshot;
}

const NOTHING = { landed: true, damage: 0, absorbed: 0, dodged: false, shieldBroken: false, counter: false };

/**
 * Apply `jutsu` to `target`: counter bonus (not for fusions), then `boost` (the bonus after a dodge), then guards, then HP.
 *
 * A burning jutsu (Amaterasu) adds its first second of burn to the hit. Unless the target dodges, the rest of
 * the burn starts and ticks at the plain rate: walls and clones take the first second, but don't stop the fire.
 */
export function applyHit(
  jutsu: Pick<Jutsu, "power" | "element" | "burn" | "signs">,
  target: Player,
  now = Date.now(),
  boost = 1,
): HitOutcome {
  const { burn, element } = jutsu;
  // Fusions (no signs of their own) hit hard enough without the counter bonus.
  const targetElement = jutsu.signs.length === 0 ? null : target.lastElement;
  const hit = computeDamage(jutsu, targetElement);
  const firstTick = computeDamage({ power: burn?.damagePerSec ?? 0, element }, targetElement);
  const total = Math.round((hit.damage + firstTick.damage) * boost);

  const before = target.snapshot(now);
  if (total <= 0 || !target.hasCharacter || before.knockedOut) {
    return { ...NOTHING, landed: false, after: before };
  }

  const { dodged, absorbed, broke } = target.guards.block(total, element, now);
  if (dodged) {
    target.boostNextAttack();
    return { ...NOTHING, dodged, after: target.snapshot(now) };
  }

  const damage = total - absorbed;
  if (damage > 0) target.takeDamage(damage, now);
  if (burn) target.ignite(burn.damagePerSec, Math.max(0, burn.durationMs - FIRST_BURN_TICK_MS), now);
  const counter = hit.counter || firstTick.counter;
  return { landed: true, damage, absorbed, dodged, shieldBroken: broke, counter, after: target.snapshot(now) };
}
