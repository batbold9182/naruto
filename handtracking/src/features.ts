// Landmarks → a fixed-length number list a classifier can compare. Most of the accuracy comes from here:
// the same sign must give (almost) the same numbers wherever the hands are in the frame and at any distance.
import { HAND_POINTS, MIDDLE_KNUCKLE, WRIST, type Hand, type Point3, type Side } from "./hands";

/** Per hand: 20 points × 3 (the wrist is the origin, so it's left out) + 1 "present" flag. */
const PER_HAND = (HAND_POINTS - 1) * 3 + 1;
/** Left hand, right hand, then the vector from the left wrist to the right wrist. */
export const FEATURE_LENGTH = PER_HAND * 2 + 3;

const dist = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Hand size: wrist → middle-finger knuckle (stable for every sign). */
function handSize(hand: Hand): number {
  const wrist = hand.points[WRIST];
  const knuckle = hand.points[MIDDLE_KNUCKLE];
  const size = wrist && knuckle ? dist(wrist, knuckle) : 0;
  return size > 1e-6 ? size : 1;
}

/**
 * Put each hand on its own side. If the tracker calls both hands "left" (it happens with crossed or
 * interlocked hands), the more confident one keeps the label and the other takes the free side.
 */
export function assignSides(hands: readonly Hand[]): Record<Side, Hand | null> {
  const out: Record<Side, Hand | null> = { left: null, right: null };
  const sorted = [...hands].sort((a, b) => b.score - a.score).slice(0, 2);
  for (const hand of sorted) {
    if (!out[hand.side]) out[hand.side] = hand;
    else {
      const other: Side = hand.side === "left" ? "right" : "left";
      if (!out[other]) out[other] = hand;
    }
  }
  return out;
}

function handFeatures(hand: Hand | null): number[] {
  if (!hand || hand.points.length < HAND_POINTS) return new Array<number>(PER_HAND).fill(0);
  const wrist = hand.points[WRIST]!;
  const size = handSize(hand);
  const out: number[] = [];
  for (let i = 1; i < HAND_POINTS; i++) {
    const p = hand.points[i]!;
    out.push((p.x - wrist.x) / size, (p.y - wrist.y) / size, (p.z - wrist.z) / size);
  }
  out.push(1);
  return out;
}

/** Features for one frame: always FEATURE_LENGTH numbers, missing hands as zeros with their flag off. */
export function toFeatures(hands: readonly Hand[]): number[] {
  const { left, right } = assignSides(hands);
  let between = [0, 0, 0];
  if (left && right) {
    const a = left.points[WRIST]!;
    const b = right.points[WRIST]!;
    const size = (handSize(left) + handSize(right)) / 2;
    between = [(b.x - a.x) / size, (b.y - a.y) / size, (b.z - a.z) / size];
  }
  return [...handFeatures(left), ...handFeatures(right), ...between];
}
