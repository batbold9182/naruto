import { CHARACTER_BY_ID, STAGE_BY_ID } from "@naruto/shared";
import { Suspense, lazy } from "react";
import { GoalList } from "../academy/GoalList";
import { CameraView } from "../components/CameraView";
import { CombatTimers } from "../components/CombatTimers";
import { EventLog } from "../components/EventLog";
import { JutsuList } from "../components/JutsuList";
import { KeyLegend } from "../components/KeyLegend";
import { LastElement } from "../components/LastElement";
import { OpponentPanel } from "../components/OpponentPanel";
import { SignTrail } from "../components/SignTrail";
import { ChakraBar, HpBar } from "../components/StatBars";
import { story } from "../services";
import { useGame } from "../store/gameStore";

// Dev builds only (frontend/src/dev); null and left out of production builds.
const DevBattlePanel = import.meta.env.DEV ? lazy(() => import("../dev/DevBattlePanel")) : null;

// PixiJS is ~0.5 MB, so it's loaded only when a battle with the arena opens.
const PixiArena = lazy(() => import("../arena/pixi/PixiArena").then((m) => ({ default: m.PixiArena })));

/**
 * Story battle vs the computer. The server runs the fight (StoryBattle); entering this screen
 * starts it and leaving (Retreat, or the result) ends it — see net/battleLifecycle.ts.
 */
export function BattleScreen({ stageId }: { stageId: string }) {
  const stage = STAGE_BY_ID.get(stageId);
  const goalsDone = useGame((s) => s.goalsDone);
  const lastElement = useGame((s) => s.snapshot?.lastElement);
  if (!stage) return null;
  const borrowed = stage.playAs ? CHARACTER_BY_ID.get(stage.playAs) : undefined;

  return (
    <main className="battle">
      <div className="battle-top screen-bar">
        <button type="button" onClick={() => story.leaveStage(stageId)}>
          ← Retreat
        </button>
        <h2 className="screen-title">{stage.title}</h2>
      </div>

      {/* 2D arena (PixiJS) for every story fight; placeholder drawings until PNGs are added. */}
      <div className="battle-view">
        <Suspense fallback={<div className="pixi-arena loading">Loading arena…</div>}>
          {/* key: a fresh scene per stage */}
          <PixiArena key={stage.id} stage={stage} />
        </Suspense>
        <CameraView compact />
      </div>

      <aside className="panel">
        {stage.goals && (
          <section>
            <h2>Goals</h2>
            <GoalList goals={stage.goals} done={goalsDone} />
            <p className="hint">You can&apos;t lose here.</p>
          </section>
        )}
        <OpponentPanel stage={stage} />

        <section>
          <h2>You</h2>
          {borrowed && <strong>{borrowed.name}</strong>}
          <HpBar />
          <ChakraBar />
          <LastElement element={lastElement} />
          <CombatTimers />
          <h2>Signs</h2>
          <SignTrail />
          <KeyLegend />
          <h2>Jutsus</h2>
          <JutsuList />
          <h2>Log</h2>
          <EventLog />
        </section>

        {DevBattlePanel && (
          <Suspense fallback={null}>
            <DevBattlePanel />
          </Suspense>
        )}
      </aside>
    </main>
  );
}
