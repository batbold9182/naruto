import { CHARACTER_BY_ID, STAGE_BY_ID, isAcademyStage, nextStage } from "@naruto/shared";
import { story } from "../services";

export function ResultScreen({ stageId, won }: { stageId: string; won: boolean }) {
  const stage = STAGE_BY_ID.get(stageId);
  if (!stage) return null;
  const next = won ? nextStage(stageId) : undefined;
  const unlocked =
    won && stage.rewards?.unlockCharacter ? CHARACTER_BY_ID.get(stage.rewards.unlockCharacter) : undefined;

  return (
    <main className="screen result">
      <h2 className={`result-title ${won ? "won" : "lost"}`}>
        {stage.goals && won ? "Practice complete" : won ? "Victory" : "Defeat"}
      </h2>
      <p className="screen-subtitle">{stage.title}</p>
      {unlocked && <p className="reward">Unlocked: {unlocked.name}</p>}

      <div className="menu-buttons">
        {next && (
          <button type="button" className="menu-button primary" onClick={() => story.startStage(next.id)}>
            Next: {next.title}
          </button>
        )}
        <button type="button" className="menu-button" onClick={() => story.startStage(stageId)}>
          {won ? "Replay" : "Try again"}
        </button>
        <button type="button" className="menu-button" onClick={() => story.leaveStage(stageId)}>
          {isAcademyStage(stageId) ? "Back to the Academy" : "Story map"}
        </button>
      </div>
    </main>
  );
}
