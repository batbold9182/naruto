import type { Sign } from "@naruto/shared";

/**
 * Anything that produces locked-in hand signs.
 * Today: the keyboard. Later: the webcam recognizer (MediaPipe + model + SignLockIn) — same interface,
 * so nothing else changes when it's plugged in.
 */
export interface SignSource {
  /** Start emitting signs. Returns a function that stops it. */
  start(onSign: (sign: Sign) => void): () => void;
}
