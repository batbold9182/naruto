// What the hand tracker sees, in a form that doesn't depend on MediaPipe (so it's testable in Node).
import { SIGNS, type Sign } from "@naruto/shared";

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export type Side = "left" | "right";

/**
 * One tracked hand: 21 points in MediaPipe's order (0 = wrist, 9 = middle-finger knuckle, …).
 * x and y are in image units with the aspect ratio corrected (x × width/height), so distances are real.
 */
export interface Hand {
  side: Side;
  /** Tracker's confidence in `side`, 0..1. */
  score: number;
  points: readonly Point3[];
}

/** What a classifier can answer: one of the 12 signs, or "none" (idle hands, transitions). */
export type Label = Sign | "none";
export const LABELS: readonly Label[] = [...SIGNS, "none"];

/** One captured video frame. `hands` is empty when no hand was found. */
export interface Sample {
  label: Label;
  /** Capture round: train on one, test on another (frames from one recording are near-duplicates). */
  round: number;
  hands: Hand[];
}

export const HAND_POINTS = 21;
export const WRIST = 0;
export const MIDDLE_KNUCKLE = 9;
