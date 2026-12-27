import { CHARACTER_BY_ID, STAGE_BY_ID, type Character } from "@naruto/shared";
import type { GameState } from "../store/gameStore";

/** Who you play right now: the character a practice fight lends you, else the one you picked. */
export function activeCharacter({ screen, character }: Pick<GameState, "screen" | "character">): Character | null {
  const borrowed = screen.name === "battle" ? STAGE_BY_ID.get(screen.stageId)?.playAs : undefined;
  return (borrowed && CHARACTER_BY_ID.get(borrowed)) || character;
}
