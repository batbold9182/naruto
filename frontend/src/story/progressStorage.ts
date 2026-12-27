// Story and Academy progress saved in the browser (localStorage). Swap for a server call once accounts exist.
// Storage can be missing or throw (private mode, blocked site data), so every access is guarded.
import { STAGE_BY_ID } from "@naruto/shared";
import { LESSONS, type LessonId } from "../academy/lessons";

const STAGES_KEY = "jutsu-dojo:story-progress:v1";
const LESSONS_KEY = "jutsu-dojo:academy-read:v1";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): StorageLike | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** A saved list of ids. Unknown ids (e.g. a stage that was removed) are dropped. */
function loadIds<T extends string>(storage: StorageLike | null, key: string, isKnown: (id: string) => id is T): T[] {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is T => typeof id === "string" && isKnown(id)) : [];
  } catch {
    return [];
  }
}

function saveIds(storage: StorageLike | null, key: string, ids: readonly string[]): void {
  try {
    storage?.setItem(key, JSON.stringify(ids));
  } catch {
    // Saving is best-effort; the game still works without it.
  }
}

const isStage = (id: string): id is string => STAGE_BY_ID.has(id);
const isLesson = (id: string): id is LessonId => LESSONS.some((l) => l.id === id);

/** Cleared stage ids. */
export function loadProgress(storage: StorageLike | null = defaultStorage()): string[] {
  return loadIds(storage, STAGES_KEY, isStage);
}

export function saveProgress(stageIds: readonly string[], storage: StorageLike | null = defaultStorage()): void {
  saveIds(storage, STAGES_KEY, stageIds);
}

/** Academy lessons the player has read to the end. */
export function loadReadLessons(storage: StorageLike | null = defaultStorage()): LessonId[] {
  return loadIds(storage, LESSONS_KEY, isLesson);
}

export function saveReadLessons(ids: readonly LessonId[], storage: StorageLike | null = defaultStorage()): void {
  saveIds(storage, LESSONS_KEY, ids);
}
