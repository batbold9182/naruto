import { CameraView } from "../components/CameraView";
import { CharacterPicker } from "../components/CharacterPicker";
import { CombatTimers } from "../components/CombatTimers";
import { EventLog } from "../components/EventLog";
import { JutsuList } from "../components/JutsuList";
import { KeyLegend } from "../components/KeyLegend";
import { SignTrail } from "../components/SignTrail";
import { ChakraBar, HpBar } from "../components/StatBars";

/** Free practice with other players on the server (the original screen). */
export function DojoScreen() {
  return (
    <main>
      <CameraView />
      <aside className="panel">
        <h2>Character</h2>
        <CharacterPicker />

        <HpBar />
        <ChakraBar />
        <CombatTimers />

        <h2>Signs</h2>
        <SignTrail />

        <h2>Keyboard fallback</h2>
        <KeyLegend />

        <h2>Jutsus</h2>
        <JutsuList />

        <h2>Log</h2>
        <EventLog />
      </aside>
    </main>
  );
}
