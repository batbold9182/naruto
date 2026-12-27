// Which jutsu the bot weaves next. Pure, so difficulty tuning is testable.
import {
  COUNTER_MULTIPLIER,
  HIT_DELAY_MS,
  beats,
  fusionChakra,
  jutsusFor,
  type Character,
  type Jutsu,
} from "@naruto/shared";
import type { Player } from "../game/Player";
import { castBecomes, fusedJutsu } from "./fusing";
import type { BotView } from "./view";

export interface Situation {
  self: Player;
  view: BotView;
  now: number;
  /** Time per sign. */
  signMs: number;
  /** Time lost around each cast (pause and rest), counted in signs. */
  restSigns: number;
}

/** A wall's worth: this share of the damage it can absorb, more once HP is below half. */
const GUARD_VALUE = 0.5;
const GUARD_VALUE_LOW_HP = 0.8;
/** Jutsus up to this power are cheap enough to waste on a dodge. */
const BAIT_MAX_POWER = 30;
const BAIT_VALUE = 25;
/** Share of a bigger attack's damage it still counts for against a dodge or a wall that stops it. */
const STOPPED_BY_DODGE = 0.2;
const STOPPED_BY_WALL = 0.15;
/** Finishing the fight counts this many times the HP that's left. */
const FINISH_BONUS = 2;

/** All the damage a jutsu can do, burn included. */
export function fullDamage(jutsu: Jutsu): number {
  return jutsu.power + (jutsu.burn ? (jutsu.burn.damagePerSec * jutsu.burn.durationMs) / 1000 : 0);
}

const timeInSigns = (jutsu: Jutsu, s: Situation) => jutsu.signs.length + s.restSigns;

/** Off cooldown (chakra not checked). */
function ready(s: Situation, character: Character): Jutsu[] {
  return jutsusFor(character).filter((j) => !s.self.isOnCooldown(j.id, s.now));
}

function usable(s: Situation, character: Character): Jutsu[] {
  const { chakra } = s.self.snapshot(s.now);
  return ready(s, character).filter((j) => j.chakraCost <= chakra);
}

function guardValue(jutsu: Jutsu, s: Situation): number {
  const { guard } = jutsu;
  // Dodging is a reaction (see read.ts), and a second wall adds nothing.
  if (!guard || guard.kind === "dodge") return 0;
  const { hp, maxHp } = s.self.snapshot(s.now);
  if (s.self.guards.timers(s.now).some((g) => g.left !== null)) return 0;
  return guard.absorbs * (hp < maxHp / 2 ? GUARD_VALUE_LOW_HP : GUARD_VALUE);
}

/** `cast`: what casting `jutsu` really does, a fusion for example. */
function attackValue(jutsu: Jutsu, cast: Jutsu, s: Situation): number {
  const { view, now } = s;
  const { foe } = view;
  let damage = fullDamage(cast);
  // A counter boosts the hit and the first second of a burn. Fusions don't counter.
  if (cast === jutsu && foe.lastElement && beats(jutsu.element, foe.lastElement)) {
    damage += (jutsu.power + (jutsu.burn?.damagePerSec ?? 0)) * (COUNTER_MULTIPLIER - 1);
  }

  const landsAt = now + timeInSigns(jutsu, s) * s.signMs + HIT_DELAY_MS;
  for (const guard of foe.guards) {
    if (guard.until <= landsAt) continue;
    if (guard.left !== null) damage = Math.max(damage * STOPPED_BY_WALL, damage - guard.left);
    else damage = damage <= BAIT_MAX_POWER ? BAIT_VALUE : damage * STOPPED_BY_DODGE;
  }
  return damage >= foe.hp ? foe.hp * FINISH_BONUS : damage;
}

/** Higher = better: what the jutsu is worth per sign of time it takes. */
export function scoreJutsu(jutsu: Jutsu, s: Situation): number {
  const { self, now } = s;
  const character = self.currentCharacter;
  if (!character) return 0;
  const cast = castBecomes(character, self.snapshot(now).chakra, self.previousCast, jutsu, now);
  return (cast.guard ? guardValue(cast, s) : attackValue(jutsu, cast, s)) / timeInSigns(jutsu, s);
}

/** The best jutsu it can cast with probability `smartness`, else a random one. */
export function chooseJutsu(s: Situation, smartness: number, rng: () => number): Jutsu | undefined {
  const character = s.self.currentCharacter;
  if (!character) return undefined;
  const options = usable(s, character);
  if (rng() >= smartness) return options[Math.floor(rng() * options.length)];

  let best: { jutsu: Jutsu; score: number } | undefined;
  for (const jutsu of options) {
    const score = scoreJutsu(jutsu, s);
    if (!best || score > best.score) best = { jutsu, score };
  }
  return best?.jutsu;
}

/** The best two jutsus to fuse, if there will be enough chakra by the time the second one is cast. */
export function chooseFusion(s: Situation): [Jutsu, Jutsu] | null {
  const character = s.self.currentCharacter;
  if (!character) return null;
  const { chakra } = s.self.snapshot(s.now);
  const seconds = ready(s, character);

  let best: { pair: [Jutsu, Jutsu]; score: number } | null = null;
  for (const first of usable(s, character)) {
    for (const second of seconds) {
      const fused = first === second ? undefined : fusedJutsu(first, second);
      if (!fused) continue;
      const signs = timeInSigns(first, s) + timeInSigns(second, s);
      const regained = ((signs - s.restSigns) * s.signMs * character.chakraRegenPerSec) / 1000;
      const cost = Math.max(fusionChakra(character), first.chakraCost + second.chakraCost);
      if (chakra + regained < cost) continue;
      const firstValue = first.guard ? guardValue(first, s) : fullDamage(first);
      const score = (firstValue + fused.power) / signs;
      if (!best || score > best.score) best = { pair: [first, second], score };
    }
  }
  return best?.pair ?? null;
}
