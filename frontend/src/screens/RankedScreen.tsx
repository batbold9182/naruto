import { story } from "../services";

/** Placeholder: ranked needs 1v1 duels, accounts and ratings first (steps 5 and 6 in DATABASE_PLAN.md). */
export function RankedScreen() {
  return (
    <main className="screen">
      <div className="screen-bar">
        <button type="button" onClick={() => story.openMenu()}>
          ← Menu
        </button>
        <h2 className="screen-title">Ranked</h2>
        <span className="stage-status">Coming soon</span>
      </div>

      <section className="panel ranked">
        <h3>1v1 against players of your level</h3>
        <ul>
          <li>Everyone starts at a rating of 1000. Win to climb, lose and you drop.</li>
          <li>Each season has its own leaderboard.</li>
          <li>You'll need to sign in, so your rating stays yours.</li>
        </ul>
        <div className="ranked-actions">
          <button type="button" disabled>
            Find match
          </button>
          <button type="button" onClick={() => story.openDojo()}>
            Practice in the Dojo
          </button>
        </div>
        <p className="hint">Ranked isn't open yet. Until then, you can fight other players in the Dojo.</p>
      </section>
    </main>
  );
}
