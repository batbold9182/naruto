import { ACADEMY, CHARACTER_BY_ID, STAGES, STARTER_CHARACTER_IDS } from "../data";
import type { Stage } from "../types";

// ---- Character unlocks -------------------------------------------------------
// Starters are always playable; everyone else unlocks by clearing the stage whose reward names them.

/** Character ids playable with this story progress. */
export function unlockedCharacterIds(cleared: ReadonlySet<string>): Set<string> {
  const ids = new Set(STARTER_CHARACTER_IDS);
  for (const stage of STAGES) {
    const reward = stage.rewards?.unlockCharacter;
    if (reward && cleared.has(stage.id)) ids.add(reward);
  }
  return ids;
}

export function isCharacterUnlocked(characterId: string, cleared: ReadonlySet<string>): boolean {
  return unlockedCharacterIds(cleared).has(characterId);
}

/** The stage that unlocks a character (undefined for starters, or characters with no unlock yet). */
export function stageUnlockingCharacter(characterId: string): Stage | undefined {
  return STAGES.find((s) => s.rewards?.unlockCharacter === characterId);
}

// ---- Stages -----------------------------------------------------------------

/** A stage is playable once every stage it requires has been cleared. */
export function isStageUnlocked(stage: Stage, cleared: ReadonlySet<string>): boolean {
  return stage.requires.every((id) => cleared.has(id));
}

/** Whether a stage is one of the Academy's practice fights. */
export function isAcademyStage(stageId: string): boolean {
  return ACADEMY.stages.some((s) => s.id === stageId);
}

/** How many story stages are cleared (the Academy doesn't count). */
export function clearedStoryStages(cleared: readonly string[]): number {
  return STAGES.filter((s) => cleared.includes(s.id)).length;
}

/** The stage after `stageId` in story order, if any. */
export function nextStage(stageId: string): Stage | undefined {
  const i = STAGES.findIndex((s) => s.id === stageId);
  return i >= 0 ? STAGES[i + 1] : undefined;
}

/** Display name of a stage's opponent. */
export function opponentName(stage: Stage): string {
  const o = stage.opponent;
  return o.kind === "dummy" ? o.name : (CHARACTER_BY_ID.get(o.characterId)?.name ?? o.characterId);
}

/** Opponent's max HP: the stage's own value if it has one (always for a dummy), else the character's. */
export function opponentMaxHp(stage: Stage): number {
  const o = stage.opponent;
  return o.maxHp ?? (o.kind === "character" ? CHARACTER_BY_ID.get(o.characterId)?.maxHp : undefined) ?? 0;
}
