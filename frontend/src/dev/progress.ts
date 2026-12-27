// Dev only: unlock every stage and character, or start over. The store change is saved to
// localStorage by the progress subscription in services.ts, like a real clear.
import { STAGES } from "@naruto/shared";
import type { GameStoreApi } from "../store/gameStore";

export function unlockAll(store: GameStoreApi): void {
  store.getState().setClearedStages(STAGES.map((s) => s.id));
}

export function resetProgress(store: GameStoreApi): void {
  store.getState().setClearedStages([]);
  store.getState().setReadLessons([]);
}
