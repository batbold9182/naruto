// Shared by the bot tests: a foe who does nothing, with any part of them overridden.
import { CHARACTER_BY_ID, JUTSU_BY_ID, type Character, type Jutsu, type Sign } from "@naruto/shared";
import { Player } from "../game/Player";
import type { BotView, FoeView } from "../ai/view";

export const jutsu = (id: string) => JUTSU_BY_ID.get(id) as Jutsu;
export const character = (id: string) => CHARACTER_BY_ID.get(id) as Character;

export function botPlayer(characterId: string): Player {
  const p = new Player("bot");
  p.useCharacter(character(characterId), 0);
  return p;
}

export function viewOf(foe: Partial<FoeView> = {}, incoming: BotView["incoming"] = []): BotView {
  return {
    foe: {
      character: character("sasuke"),
      hp: 250,
      chakra: 100,
      lastElement: null,
      guards: [],
      signs: [],
      lastCast: null,
      ...foe,
    },
    incoming,
  };
}

/** Signs made `gapMs` apart, the last one at `lastAt`. */
export function signsAt(signs: readonly Sign[], lastAt: number, gapMs: number): FoeView["signs"] {
  return signs.map((sign, i) => ({ sign, ts: lastAt - (signs.length - 1 - i) * gapMs }));
}
