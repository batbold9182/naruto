// Dev tools entry point. main.tsx loads this only in dev builds (`npm run dev:frontend`), through a dynamic
// import behind import.meta.env.DEV, so none of frontend/src/dev ships in the production build.
// Game code must not import from dev/ any other way (an ESLint rule checks this).
import type { DevCheats } from "@naruto/shared";
import { handleSign, socket } from "../services";
import { handSigns } from "./tools";
import { gameStore } from "../store/gameStore";
import { bindDevHotkeys } from "./hotkeys";
import { resetProgress, unlockAll } from "./progress";
import { devCaster } from "./tools";

export interface DevConsole {
  /** Cast by jutsu id ("amaterasu") or 0-based list position. */
  cast: typeof devCaster.cast;
  /** Unlock every stage and character. */
  unlockAll(): void;
  /** Clear story progress. */
  reset(): void;
  /** Change server cheats, e.g. dev.cheats({ godMode: true }) (needs npm run dev:server:cheats). */
  cheats(change: Partial<DevCheats>): void;
}

declare global {
  interface Window {
    dev?: DevConsole;
  }
}

export function installDevTools(): () => void {
  const unbind = bindDevHotkeys((index) => devCaster.cast(index));
  // Webcam hand signs, trained on the Hand Lab samples saved in this browser (see model/README.md).
  const stopHandSigns = handSigns.start(handleSign);
  window.dev = {
    cast: (which) => devCaster.cast(which),
    unlockAll: () => unlockAll(gameStore),
    reset: () => resetProgress(gameStore),
    cheats: (change) => socket.emit("devCheats", change),
  };
  console.info("Dev tools: Shift+1…= casts a jutsu; window.dev has cast(), unlockAll(), reset(), cheats().");
  return () => {
    unbind();
    stopHandSigns();
    delete window.dev;
  };
}
