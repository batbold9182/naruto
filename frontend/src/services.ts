// App-wide singletons that live outside React, and the function that wires them together.
import type { Sign } from "@naruto/shared";
import { Webcam } from "./camera/webcam";
import { createCommands } from "./game/commands";
import { createHpDirector } from "./game/hpDirector";
import { createStoryCommands } from "./game/storyCommands";
import { createKeyboardSignSource } from "./input/keyboard";
import { bindShortcuts } from "./input/shortcuts";
import { bindBattleLifecycle } from "./net/battleLifecycle";
import { bindSocket } from "./net/bindSocket";
import { bindDojoLifecycle } from "./net/dojoLifecycle";
import { createSocket } from "./net/socket";
import { gameStore } from "./store/gameStore";
import { canWeaveSigns, isPlayScreen } from "./store/screens";
import { loadProgress, saveProgress } from "./story/progressStorage";

export const socket = createSocket();
export const webcam = new Webcam(gameStore);
export const commands = createCommands(gameStore, socket);
export const story = createStoryCommands(gameStore);
/** HP drops when the hit lands in the arena (fed by bindSocket and PixiArena). */
export const hpDirector = createHpDirector(gameStore);

const SEQUENCE_EXPIRY_CHECK_MS = 250;

/** Every sign source feeds this. Signs count in the dojo and in battles after the countdown — not in menus,
 * dialogue or the 3-2-1. */
export function handleSign(sign: Sign): void {
  const { screen, battlePhase } = gameStore.getState();
  if (canWeaveSigns(screen, battlePhase)) commands.makeSign(sign);
}

/** Start everything. Called once from main.tsx, before React renders. */
export function startGame(): () => void {
  bindSocket(socket, gameStore, {
    director: hpDirector,
    onBattleEnded: (stageId, won) => story.battleEnded(stageId, won),
  });
  // Entering / leaving the battle screen starts / leaves the server-side battle.
  const unbindBattle = bindBattleLifecycle(gameStore, socket);
  // Same for the dojo: other players can only hit you while its screen is open.
  const unbindDojo = bindDojoLifecycle(gameStore, socket);

  // Story progress: load once, save whenever it changes.
  gameStore.getState().setClearedStages(loadProgress());
  const unsubscribeProgress = gameStore.subscribe((state, prev) => {
    if (state.clearedStages !== prev.clearedStages) saveProgress(state.clearedStages);
  });

  // The webcam hand-sign source is added by the dev tools for now (dev/index.ts).
  const signSources = [createKeyboardSignSource()];
  const stopSources = signSources.map((src) => src.start(handleSign));
  const unbindShortcuts = bindShortcuts({
    toggleCamera: () => {
      if (isPlayScreen(gameStore.getState().screen)) webcam.toggle();
    },
  });

  // Start the webcam the first time a play screen opens (not on the menu).
  let cameraStarted = false;
  const startCameraWhenNeeded = () => {
    if (!cameraStarted && isPlayScreen(gameStore.getState().screen)) {
      cameraStarted = true;
      void webcam.start();
    }
  };
  const unsubscribeCamera = gameStore.subscribe(startCameraWhenNeeded);
  startCameraWhenNeeded();

  // Clear the on-screen sequence when it times out.
  const expiry = setInterval(() => gameStore.getState().expireSequence(performance.now()), SEQUENCE_EXPIRY_CHECK_MS);

  socket.connect();

  return () => {
    stopSources.forEach((stop) => stop());
    unbindShortcuts();
    unsubscribeProgress();
    unbindBattle();
    unbindDojo();
    unsubscribeCamera();
    clearInterval(expiry);
    socket.disconnect();
    webcam.stop();
  };
}
