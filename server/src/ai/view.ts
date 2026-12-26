// What the bot may know about the player: only what the player can see about the bot too (so no cooldowns).
import type { Character, Element, Jutsu } from "@naruto/shared";
import type { PreviousCast } from "../game/castJutsu";
import type { FlyingHits } from "../game/FlyingHits";
import type { GuardTimer } from "../game/Guards";
import type { Player } from "../game/Player";
import type { TimedSign } from "../game/SignBuffer";

export interface FoeView {
  character: Character | null;
  hp: number;
  chakra: number;
  /** Element of their last attack: what counters work against. */
  lastElement: Element | null;
  guards: readonly GuardTimer[];
  /** Signs since their last cast, oldest first. */
  signs: readonly TimedSign[];
  /** The cast their next one could fuse with. */
  lastCast: PreviousCast | null;
}

export interface BotView {
  foe: FoeView;
  /** Attacks in the air, flying at the bot, in landing order. */
  incoming: readonly { jutsu: Jutsu; landsAt: number }[];
}

/** What `self` sees of `foe` right now. */
export function lookAt(foe: Player, self: Player, hits: FlyingHits, now: number): BotView {
  const { hp, chakra } = foe.snapshot(now);
  return {
    foe: {
      character: foe.currentCharacter,
      hp,
      chakra,
      lastElement: foe.lastElement,
      guards: foe.guards.timers(now),
      signs: foe.recentSigns,
      lastCast: foe.previousCast,
    },
    incoming: hits.flyingAt(self),
  };
}
