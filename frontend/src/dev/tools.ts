// Dev only: the app-wide dev caster, shared by the hotkeys, the panels and window.dev.
import { commands } from "../services";
import { gameStore } from "../store/gameStore";
import { createDevCaster } from "./devCast";

export const devCaster = createDevCaster(gameStore, commands);

/** Key label for list position `index` (Shift + this key casts it). */
export const HOTKEY_LABELS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="] as const;
