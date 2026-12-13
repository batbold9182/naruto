import { computeDamage, type DamageResult, type Jutsu, type PlayerSnapshot } from "@naruto/shared";
import type { Player } from "./Player";

/** The first second of a burn lands with the hit; the rest ticks over time. */
const FIRST_BURN_TICK_MS = 1000;

export interface HitOutcome extends DamageResult {
  /** False if nothing happened (zero damage, target has no character, or already knocked out). */
  landed: boolean;
  /** Target state after the hit. */
  after: PlayerSnapshot;
}

/**
 * Apply `jutsu` to `target`: counter bonus and guards via computeDamage, then subtract HP.
 *
 * A burning jutsu (Amaterasu) adds its first second of burn to the hit, so counters and guards apply to
 * that first tick. If the hit lands and doesn't knock out, the rest of the burn starts and ticks at the
 * plain rate, ignoring counters and guards.
 */
export function applyHit(
  jutsu: Pick<Jutsu, "power" | "element" | "burn">,
  target: Player,
  now = Date.now(),
): HitOutcome {
  const defense = target.defense(now);
  const hit = computeDamage(jutsu, defense);
  const { burn } = jutsu;
  const firstTick = burn ? computeDamage({ power: burn.damagePerSec, element: jutsu.element }, defense) : null;

  const damage = hit.damage + (firstTick?.damage ?? 0);
  const counter = hit.counter || (firstTick?.counter ?? false);
  const guarded = hit.guarded || (firstTick?.guarded ?? false);
  const landed = damage > 0 && target.takeDamage(damage, now);

  if (burn && landed) {
    target.ignite(burn.damagePerSec, Math.max(0, burn.durationMs - FIRST_BURN_TICK_MS), now);
  }
  return { damage, counter, guarded, landed, after: target.snapshot(now) };
}
