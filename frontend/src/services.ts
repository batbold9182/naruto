// App-wide singletons that live outside React, and the function that wires them together.
import { Webcam } from "./camera/webcam";
import { createCommands } from "./game/commands";
import { createKeyboardSignSource } from "./input/keyboard";
import { bindShortcuts } from "./input/shortcuts";
import { bindSocket } from "./net/bindSocket";
import { createSocket } from "./net/socket";
import { gameStore } from "./store/gameStore";

export const socket = createSocket();
export const webcam = new Webcam(gameStore);
export const commands = createCommands(gameStore, socket);

const SEQUENCE_EXPIRY_CHECK_MS = 250;

/** Start everything. Called once from main.tsx, before React renders. */
export function startGame(): () => void {
  bindSocket(socket, gameStore);

  const signSources = [createKeyboardSignSource()]; // + webcam recognizer later
  const stopSources = signSources.map((src) => src.start((sign) => commands.makeSign(sign)));
  const unbindShortcuts = bindShortcuts({ toggleCamera: () => webcam.toggle() });

  // Clear the on-screen sequence when it times out.
  const expiry = setInterval(() => gameStore.getState().expireSequence(performance.now()), SEQUENCE_EXPIRY_CHECK_MS);

  socket.connect();
  void webcam.start();

  return () => {
    stopSources.forEach((stop) => stop());
    unbindShortcuts();
    clearInterval(expiry);
    socket.disconnect();
    webcam.stop();
  };
}
