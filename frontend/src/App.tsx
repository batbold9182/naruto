import { CameraView } from "./components/CameraView";
import { CharacterPicker } from "./components/CharacterPicker";
import { EventLog } from "./components/EventLog";
import { Header } from "./components/Header";
import { JutsuList } from "./components/JutsuList";
import { KeyLegend } from "./components/KeyLegend";
import { SignTrail } from "./components/SignTrail";
import { ChakraBar, HpBar } from "./components/StatBars";

/** Layout only. Each component reads its own slice of the store. */
export function App() {
  return (
    <>
      <Header />
      <main>
        <CameraView />
        <aside className="panel">
          <h2>Character</h2>
          <CharacterPicker />

          <HpBar />
          <ChakraBar />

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
    </>
  );
}
