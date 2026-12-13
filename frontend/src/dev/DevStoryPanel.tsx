// Dev only: unlock every stage and character, or start the story over.
import { gameStore } from "../store/gameStore";
import { resetProgress, unlockAll } from "./progress";

export default function DevStoryPanel() {
  return (
    <section className="panel dev-tools">
      <h2>Dev: progress</h2>
      <button type="button" onClick={() => unlockAll(gameStore)}>
        Unlock all
      </button>
      <button type="button" onClick={() => resetProgress(gameStore)}>
        Reset
      </button>
    </section>
  );
}
