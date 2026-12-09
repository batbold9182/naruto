// Character registry.
// To add a character: create `<id>.ts` next to this file with defineCharacter(...), add it below,
// and give some story stage `rewards: { unlockCharacter: "<id>" }` so players can unlock it.
import type { CharacterKit } from "./define";
import { gaara } from "./gaara";
import { genin } from "./genin";
import { kakashi } from "./kakashi";
import { lee } from "./lee";
import { naruto } from "./naruto";
import { sakura } from "./sakura";
import { sasuke } from "./sasuke";
import { itachi } from "./itachi";
import { jiraiya } from "./jiraiya";

/** Display order of the character select screen. */
export const CHARACTER_KITS: readonly CharacterKit[] = [
  genin,
  naruto,
  sasuke,
  kakashi,
  sakura,
  gaara,
  lee,
  itachi,
  jiraiya,
];

/** Playable from the very first launch. Everyone else is unlocked by beating them in story mode. */
export const STARTER_CHARACTER_IDS: readonly string[] = ["genin"];

export type { CharacterKit, SignatureJutsu } from "./define";
export { defineCharacter } from "./define";
