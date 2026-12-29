import { STAGES, clearedStoryStages } from "@naruto/shared";
import { story } from "../services";
import { useGame } from "../store/gameStore";

export function MainMenu() {
  const cleared = useGame((s) => clearedStoryStages(s.clearedStages));
  /** New players are sent to the Academy first, everyone else to the story. */
  const isNew = cleared === 0;
  const highlight = (on: boolean) => `menu-button${on ? " primary" : ""}`;

  return (
    <main className="screen menu">
      <h2 className="screen-title">Jutsu Dojo</h2>
      <p className="screen-subtitle">Weave hand signs. Cast jutsus. Fuse them.</p>
      <div className="menu-buttons">
        <button type="button" className={highlight(isNew)} onClick={() => story.openAcademy()}>
          Academy
          <small>{isNew ? "New here? Start with the basics" : "Signs, elements and fusions"}</small>
        </button>
        <button type="button" className={highlight(!isNew)} onClick={() => story.openStoryMap()}>
          Story
          <small>
            {cleared} / {STAGES.length} stages cleared
          </small>
        </button>
        <button type="button" className="menu-button" onClick={() => story.openDojo()}>
          Dojo
          <small>Free practice with other players</small>
        </button>
        <button type="button" className="menu-button" onClick={() => story.openRanked()}>
          Ranked
          <small>1v1 for rating · coming soon</small>
        </button>
      </div>
    </main>
  );
}
