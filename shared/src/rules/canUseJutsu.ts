import { CASTABLE_JUTSUS } from "../data";
import type { Character, Jutsu } from "../types";

/** Signature jutsus belong to one character; others need a matching chakra nature. */
export function canUseJutsu(character: Character, jutsu: Jutsu): boolean {
  if (jutsu.owner) return jutsu.owner === character.id;
  if (jutsu.element === "none") return true;
  return character.natures.includes(jutsu.element);
}

/** Every castable jutsu this character can use. */
export function jutsusFor(character: Character): Jutsu[] {
  return CASTABLE_JUTSUS.filter((j) => canUseJutsu(character, j));
}

export function signatureJutsusOf(character: Character): Jutsu[] {
  return CASTABLE_JUTSUS.filter((j) => j.owner === character.id);
}
