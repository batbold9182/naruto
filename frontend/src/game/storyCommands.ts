// Story-mode navigation actions. Screens call these; the flow rules live in storyFlow.ts.
import { STAGE_BY_ID, isStageUnlocked } from "@naruto/shared";
import { LESSONS, lessonOf, type LessonId } from "../academy/lessons";
import type { GameStoreApi } from "../store/gameStore";
import { afterBattle, afterDialogue, enterStage } from "./storyFlow";

/** Let the final hit (and the target falling over) play before leaving the battle screen. */
export const BATTLE_END_DELAY_MS = 1200;

export interface StoryCommands {
  openMenu(): void;
  openDojo(): void;
  openStoryMap(): void;
  openRanked(): void;
  /** Opens the Academy on a lesson (the first by default). */
  openAcademy(lessonId?: LessonId): void;
  /** The player read a lesson to the end: mark it, and open the next one (after the last, the story map). */
  finishLesson(lessonId: LessonId): void;
  /** Go back to where `stageId` was started: its Academy lesson, or the story map. */
  leaveStage(stageId: string): void;
  /** Starts a stage if it's unlocked and a character is picked. Returns false otherwise. */
  startStage(stageId: string): boolean;
  /** The current dialogue ran out of lines. */
  finishDialogue(): void;
  /**
   * The server ended the battle on `stageId`. A win is saved at once, even if the player has already left;
   * the result shows after BATTLE_END_DELAY_MS, and only if they're still in that same battle.
   */
  battleEnded(stageId: string, won: boolean): void;
  /** End the battle on screen right now (dev buttons). */
  finishBattle(won: boolean): void;
}

export function createStoryCommands(store: GameStoreApi): StoryCommands {
  const s = () => store.getState();
  const openStoryMap = () => s().navigate({ name: "storyMap" });
  const openAcademy = (lessonId: LessonId = LESSONS[0].id) => s().navigate({ name: "academy", lessonId });

  return {
    openMenu: () => s().navigate({ name: "menu" }),
    openDojo: () => s().navigate({ name: "dojo" }),
    openStoryMap,
    openRanked: () => s().navigate({ name: "ranked" }),
    openAcademy,

    finishLesson(lessonId) {
      s().readLesson(lessonId);
      const next = LESSONS[LESSONS.findIndex((l) => l.id === lessonId) + 1];
      if (next) openAcademy(next.id);
      else openStoryMap();
    },

    leaveStage(stageId) {
      const lesson = lessonOf(stageId);
      if (lesson) openAcademy(lesson.id);
      else openStoryMap();
    },

    startStage(stageId) {
      const stage = STAGE_BY_ID.get(stageId);
      if (!stage || !s().character || !isStageUnlocked(stage, new Set(s().clearedStages))) return false;
      s().navigate(enterStage(stageId));
      return true;
    },

    finishDialogue() {
      const screen = s().screen;
      if (screen.name !== "dialogue") return;
      s().navigate(afterDialogue(screen.stageId, screen.phase));
    },

    finishBattle(won) {
      const screen = s().screen;
      if (screen.name !== "battle") return;
      if (won) s().clearStage(screen.stageId);
      s().navigate(afterBattle(screen.stageId, won));
    },

    battleEnded(stageId, won) {
      if (won) s().clearStage(stageId);
      const battle = s().screen;
      if (battle.name !== "battle" || battle.stageId !== stageId) return;
      setTimeout(() => {
        // Every navigation makes a new screen object, so this also spots a replay of the same stage.
        if (s().screen === battle) s().navigate(afterBattle(stageId, won));
      }, BATTLE_END_DELAY_MS);
    },
  };
}
