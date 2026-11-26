// Character registry.
// To add a character: create `<id>.ts` next to this file with defineCharacter(...), then add it below.
import type { CharacterKit } from "./define";
import { gaara } from "./gaara";
import { kakashi } from "./kakashi";
import { naruto } from "./naruto";
import { sakura } from "./sakura";
import { sasuke } from "./sasuke";

/** Display order of the character select screen. */
export const CHARACTER_KITS: readonly CharacterKit[] = [naruto, sasuke, kakashi, sakura, gaara];

export type { CharacterKit, SignatureJutsu } from "./define";
export { defineCharacter } from "./define";
