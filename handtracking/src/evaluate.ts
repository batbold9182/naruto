// Stage 0's report: how well landmarks alone tell the signs apart, measured fairly
// (train on one capture round, test on another).
import { toFeatures } from "./features";
import { LABELS, type Label, type Sample } from "./hands";
import { Knn } from "./knn";

export interface LabelStats {
  label: Label;
  /** Test frames with at least one hand. */
  tested: number;
  correct: number;
  /** correct / tested (0 when nothing was tested). */
  accuracy: number;
  /** Share of this label's test frames where both hands were found. */
  bothHandsRate: number;
}

export interface Evaluation {
  /** confusion[actual][predicted], both indexed like LABELS. */
  confusion: number[][];
  perLabel: LabelStats[];
  /** Over every tested frame. */
  accuracy: number;
}

/** Signs pass at ≥ 90% accuracy with both hands found in ≥ 90% of frames (see model/README.md). */
export const PASS_ACCURACY = 0.9;
export const PASS_BOTH_HANDS = 0.9;

export function passes(stats: LabelStats): boolean {
  if (stats.label === "none") return stats.accuracy >= PASS_ACCURACY;
  return stats.accuracy >= PASS_ACCURACY && stats.bothHandsRate >= PASS_BOTH_HANDS;
}

/** Training examples from samples: frames with no hands only count for "none". */
export function examplesFrom(samples: readonly Sample[]) {
  return samples
    .filter((s) => s.hands.length > 0 || s.label === "none")
    .map((s) => ({ label: s.label, features: toFeatures(s.hands) }));
}

export function evaluate(samples: readonly Sample[], trainRound = 1, testRound = 2, k = 5): Evaluation {
  const knn = new Knn(examplesFrom(samples.filter((s) => s.round === trainRound)), k);
  const test = samples.filter((s) => s.round === testRound);
  const confusion = LABELS.map(() => new Array<number>(LABELS.length).fill(0));
  const perLabel = LABELS.map((label): LabelStats => {
    const frames = test.filter((s) => s.label === label);
    const both = frames.filter((s) => s.hands.length >= 2).length;
    return { label, tested: 0, correct: 0, accuracy: 0, bothHandsRate: frames.length ? both / frames.length : 0 };
  });

  for (const s of test) {
    if (s.hands.length === 0 && s.label !== "none") continue; // a tracking miss, counted in bothHandsRate
    const actual = LABELS.indexOf(s.label);
    const predicted = LABELS.indexOf(knn.classify(toFeatures(s.hands)).label);
    confusion[actual]![predicted]! += 1;
    const stats = perLabel[actual]!;
    stats.tested += 1;
    if (actual === predicted) stats.correct += 1;
  }

  let tested = 0;
  let correct = 0;
  for (const stats of perLabel) {
    stats.accuracy = stats.tested ? stats.correct / stats.tested : 0;
    tested += stats.tested;
    correct += stats.correct;
  }
  return { confusion, perLabel, accuracy: tested ? correct / tested : 0 };
}

export type Decision = "landmarks" | "landmarks-with-fixes" | "image-model";

/**
 * Stage 0's go/no-go, from how many of the 12 signs pass:
 * 11–12 → stage A with landmarks only; 8–10 → stage A plus fixes for the weak signs; ≤ 7 → plan the image model.
 */
export function decide(evaluation: Evaluation): { decision: Decision; passed: number } {
  const passed = evaluation.perLabel.filter((s) => s.label !== "none" && passes(s)).length;
  const decision = passed >= 11 ? "landmarks" : passed >= 8 ? "landmarks-with-fixes" : "image-model";
  return { decision, passed };
}
