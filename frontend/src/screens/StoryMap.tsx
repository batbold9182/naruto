import { CHAPTERS, isStageUnlocked, opponentName, type Stage } from "@naruto/shared";
import { Suspense, lazy, useMemo } from "react";
import { CharacterPicker } from "../components/CharacterPicker";
import { story } from "../services";
import { useGame } from "../store/gameStore";

// Dev builds only (frontend/src/dev); null and left out of production builds.
const DevStoryPanel = import.meta.env.DEV ? lazy(() => import("../dev/DevStoryPanel")) : null;

type StageStatus = "cleared" | "open" | "locked";

function StageCard({ stage, status, canStart }: { stage: Stage; status: StageStatus; canStart: boolean }) {
  return (
    <li className={`stage-card ${status}`}>
      <div className="stage-head">
        <strong>{stage.title}</strong>
        <span className={`stage-status ${status}`}>{status === "cleared" ? "✓ cleared" : status}</span>
      </div>
      <small className="stage-opponent">vs {opponentName(stage)}</small>
      <p>{stage.description}</p>
      <button type="button" disabled={status === "locked" || !canStart} onClick={() => story.startStage(stage.id)}>
        {status === "cleared" ? "Replay" : "Fight"}
      </button>
    </li>
  );
}

export function StoryMap() {
  const clearedList = useGame((s) => s.clearedStages);
  const hasCharacter = useGame((s) => s.character !== null);
  const cleared = useMemo(() => new Set(clearedList), [clearedList]);

  const statusOf = (stage: Stage): StageStatus =>
    cleared.has(stage.id) ? "cleared" : isStageUnlocked(stage, cleared) ? "open" : "locked";

  return (
    <main className="screen story-map">
      <div className="screen-bar">
        <button type="button" onClick={() => story.openMenu()}>
          ← Menu
        </button>
        <h2 className="screen-title">Story</h2>
      </div>

      <section className="panel">
        <h2>Your character</h2>
        <CharacterPicker />
        {!hasCharacter && <p className="hint">Pick a character to start a stage.</p>}
      </section>

      {DevStoryPanel && (
        <Suspense fallback={null}>
          <DevStoryPanel />
        </Suspense>
      )}

      {CHAPTERS.map((chapter) => (
        <section key={chapter.id} className="chapter">
          <h3>{chapter.title}</h3>
          <ol className="stage-list">
            {chapter.stages.map((stage) => (
              <StageCard key={stage.id} stage={stage} status={statusOf(stage)} canStart={hasCharacter} />
            ))}
          </ol>
        </section>
      ))}
    </main>
  );
}
