// Registry: builds the lookup tables everything else uses.
import type { Character, Jutsu } from "../types";
import { CHARACTER_KITS } from "./characters";
import { COMMON_JUTSUS } from "./jutsus/common";
import { FUSED_JUTSUS } from "./jutsus/fused";
import { DEFAULT_JUTSU } from "./jutsus/default";

export * from "./signs";
export * from "./elements";
export * from "./fusions";
export { COMMON_JUTSUS } from "./jutsus/common";
export { FUSED_JUTSUS } from "./jutsus/fused";
export { DEFAULT_JUTSU } from "./jutsus/default";
export {
  CHARACTER_KITS,
  STARTER_CHARACTER_IDS,
  defineCharacter,
  type CharacterKit,
  type SignatureJutsu,
} from "./characters";
export { ACADEMY, CHAPTERS, STAGES, STAGE_BY_ID } from "./story";

export const CHARACTERS: readonly Character[] = CHARACTER_KITS.map((k) => k.character);

export const CHARACTER_BY_ID: ReadonlyMap<string, Character> = new Map(CHARACTERS.map((c) => [c.id, c]));

/** Every character's signature jutsus (owner set). */
export const SIGNATURE_JUTSUS: readonly Jutsu[] = CHARACTER_KITS.flatMap((k) => k.signatureJutsus);

/** Everything that can be cast with signs. */
export const CASTABLE_JUTSUS: readonly Jutsu[] = [...DEFAULT_JUTSU, ...COMMON_JUTSUS, ...SIGNATURE_JUTSUS];

export const ALL_JUTSUS: readonly Jutsu[] = [...CASTABLE_JUTSUS, ...FUSED_JUTSUS];

export const JUTSU_BY_ID: ReadonlyMap<string, Jutsu> = new Map(ALL_JUTSUS.map((j) => [j.id, j]));
