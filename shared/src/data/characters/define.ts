import type { Character, Jutsu } from "../../types";

/** A signature jutsu as written in a character file — `owner` is filled in automatically. */
export type SignatureJutsu = Omit<Jutsu, "owner">;

export interface CharacterKit {
  character: Character;
  /** This character's signature jutsus, each with `owner` set to the character id. */
  signatureJutsus: readonly Jutsu[];
}

export function defineCharacter(character: Character, signatureJutsus: readonly SignatureJutsu[]): CharacterKit {
  return {
    character,
    signatureJutsus: signatureJutsus.map((j) => ({ ...j, owner: character.id })),
  };
}
