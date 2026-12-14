// Dev only: the app-wide dev caster, shared by the hotkeys, the panels and window.dev.
import { HandSignInput } from "../camera/handSignInput";
import { commands, webcam } from "../services";
import { gameStore } from "../store/gameStore";
import { createDevCaster } from "./devCast";

export const devCaster = createDevCaster(gameStore, commands);

/** Webcam hand signs (started in index.ts, shown in HandSignsPanel). */
export const handSigns = new HandSignInput(webcam);

/** Key label for list position `index` (Shift + this key casts it). */
export const HOTKEY_LABELS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="] as const;
