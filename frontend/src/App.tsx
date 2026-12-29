import { Header } from "./components/Header";
import { AcademyScreen } from "./screens/AcademyScreen";
import { BattleScreen } from "./screens/BattleScreen";
import { DialogueScreen } from "./screens/DialogueScreen";
import { DojoScreen } from "./screens/DojoScreen";
import { MainMenu } from "./screens/MainMenu";
import { RankedScreen } from "./screens/RankedScreen";
import { ResultScreen } from "./screens/ResultScreen";
import { StoryMap } from "./screens/StoryMap";
import { useGame, type Screen } from "./store/gameStore";

function CurrentScreen({ screen }: { screen: Screen }) {
  switch (screen.name) {
    case "menu":
      return <MainMenu />;
    case "dojo":
      return <DojoScreen />;
    case "academy":
      return <AcademyScreen lessonId={screen.lessonId} />;
    case "storyMap":
      return <StoryMap />;
    case "ranked":
      return <RankedScreen />;
    case "dialogue":
      // key: restart at line 1 when the stage or phase changes
      return <DialogueScreen key={`${screen.stageId}:${screen.phase}`} stageId={screen.stageId} phase={screen.phase} />;
    case "battle":
      return <BattleScreen stageId={screen.stageId} />;
    case "result":
      return <ResultScreen stageId={screen.stageId} won={screen.won} />;
  }
}

/** Header + the current screen. Navigation lives in the store (`screen`), changed via `story.*` commands. */
export function App() {
  const screen = useGame((s) => s.screen);
  return (
    <>
      <Header />
      <CurrentScreen screen={screen} />
    </>
  );
}
