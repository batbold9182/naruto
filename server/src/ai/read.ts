// Seeing an attack coming and picking a guard for it. Pure: Bot decides whether it notices at all.
import {
  HIT_DELAY_MS,
  SEQUENCE_TIMEOUT_MS,
  dealsDamage,
  jutsusFor,
  type Element,
  type Guard,
  type Jutsu,
} from "@naruto/shared";
import type { Player } from "../game/Player";
import type { TimedSign } from "../game/SignBuffer";
import { fullDamage } from "./choose";
import { castBecomes } from "./fusing";
import type { BotView } from "./view";

export interface Attack {
  /** The same for as long as it's the same attack, so the bot notices it (or not) once. */
  key: string;
  damage: number;
  /** The part a wall or Clone can stop: not the rest of a burn. */
  blockable: number;
  element: Element;
  /** For signs, an estimate. */
  landsAt: number;
}

/** Signs it takes to recognize a jutsu. */
const MIN_SIGNS = 2;
/** A pause longer than this between signs isn't the player's normal speed. */
const MAX_SIGN_GAP_MS = 1200;
/** Smaller hits aren't worth a guard. */
const MIN_DAMAGE = 30;
/** Damage a bot could do instead with the time of one sign: what guarding costs. */
const SIGN_VALUE = 12;
/** Be ready this long before the hit. */
const SAFETY_MS = 50;
/** The hit may come a little later than expected, so a guard has to last longer than needed. */
const LATE_MS = 200;

function toAttack(key: string, jutsu: Jutsu, landsAt: number): Attack {
  const blockable = jutsu.power + (jutsu.burn?.damagePerSec ?? 0);
  return { key, damage: fullDamage(jutsu), blockable, element: jutsu.element, landsAt };
}

/** How many of the last signs are the start of `jutsu` (0 if they aren't). */
function signsMade(jutsu: Jutsu, signs: readonly TimedSign[]): number {
  for (let count = Math.min(jutsu.signs.length - 1, signs.length); count >= MIN_SIGNS; count--) {
    const tail = signs.slice(-count);
    if (tail.every(({ sign }, i) => sign === jutsu.signs[i])) return count;
  }
  return 0;
}

/**
 * The next attack to expect: one in the air, or else the jutsu whose first signs the foe is weaving (the one that
 * fits most signs, then the most dangerous one).
 *
 * @param castPauseSigns how long the foe waits between the last sign and the cast, in signs (a player doesn't)
 */
export function predictAttack({ foe, incoming }: BotView, now: number, castPauseSigns = 0): Attack | null {
  const flying = incoming[0];
  if (flying) return toAttack(`hit:${flying.landsAt}`, flying.jutsu, flying.landsAt);

  const { character, signs } = foe;
  const last = signs.at(-1);
  if (!character || !last || now - last.ts > SEQUENCE_TIMEOUT_MS) return null;

  let best: { made: number; attack: Attack } | null = null;
  for (const jutsu of jutsusFor(character)) {
    const made = dealsDamage(jutsu) ? signsMade(jutsu, signs) : 0;
    const first = signs.at(-made);
    if (made === 0 || !first) continue;
    const gapMs = Math.min(MAX_SIGN_GAP_MS, (last.ts - first.ts) / (made - 1));
    const castAt = last.ts + (jutsu.signs.length - made + castPauseSigns) * gapMs;
    const becomes = castBecomes(character, foe.chakra, foe.lastCast, jutsu, first.ts);
    const attack = toAttack(`signs:${first.ts}`, becomes, castAt + HIT_DELAY_MS);
    if (!best || made > best.made || (made === best.made && attack.damage > best.attack.damage))
      best = { made, attack };
  }
  return best?.attack ?? null;
}

function damageStopped(guard: Guard, attack: Attack): number {
  if (guard.kind === "dodge") return attack.damage;
  const strength = guard.kind === "shield" && guard.doubleAgainst === attack.element ? 2 : 1;
  return Math.min(guard.absorbs * strength, attack.blockable);
}

/**
 * The guard to answer `attack` with: ready in time, still up when it lands, and stopping more damage than the bot
 * could do itself in that time. null if there's none, or if a guard is up already.
 *
 * @param opts.signsLost signs of the current jutsu that would be thrown away
 */
export function chooseGuard(
  self: Player,
  attack: Attack,
  opts: { now: number; signMs: number; nextSignAt: number; signsLost: number },
): Jutsu | null {
  const character = self.currentCharacter;
  if (!character || attack.damage < MIN_DAMAGE) return null;
  if (self.guards.timers(opts.now).some((g) => g.until > attack.landsAt)) return null;

  const { chakra } = self.snapshot(opts.now);
  let best: { jutsu: Jutsu; worth: number } | null = null;
  for (const jutsu of jutsusFor(character)) {
    const { guard } = jutsu;
    if (!guard || jutsu.chakraCost > chakra || self.isOnCooldown(jutsu.id, opts.now)) continue;
    const startAt = Math.max(opts.now, opts.nextSignAt);
    // A wall that fuses with the last jutsu doesn't go up.
    if (castBecomes(character, chakra, self.previousCast, jutsu, startAt) !== jutsu) continue;
    const upAt = startAt + (jutsu.signs.length - 1) * opts.signMs;
    if (upAt + SAFETY_MS > attack.landsAt || upAt + guard.durationMs < attack.landsAt + LATE_MS) continue;
    const worth = damageStopped(guard, attack) - (jutsu.signs.length + opts.signsLost) * SIGN_VALUE;
    if (worth > 0 && (!best || worth > best.worth)) best = { jutsu, worth };
  }
  return best?.jutsu ?? null;
}
