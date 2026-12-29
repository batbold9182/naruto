import type { LessonId } from "../academy/lessons";

/** Which screen is showing. App.tsx renders one screen per `name`. */
export type Screen =
  | { name: "menu" }
  | { name: "dojo" }
  | { name: "academy"; lessonId: LessonId }
  | { name: "storyMap" }
  | { name: "ranked" }
  | { name: "dialogue"; stageId: string; phase: "before" | "after" }
  | { name: "battle"; stageId: string }
  | { name: "result"; stageId: string; won: boolean };

/**
 * A story battle opens with a 3-2-1 countdown (while the arena loads its art);
 * the server-side fight starts when it switches to "fighting".
 */
export type BattlePhase = "countdown" | "fighting";

/** Screens where the camera is shown (dojo, battle). */
export function isPlayScreen(screen: Screen): boolean {
  return screen.name === "dojo" || screen.name === "battle";
}

/** Whether sign input counts right now: always in the dojo, in a battle only after the countdown. */
export function canWeaveSigns(screen: Screen, battlePhase: BattlePhase): boolean {
  if (screen.name === "dojo") return true;
  return screen.name === "battle" && battlePhase === "fighting";
}
