import { describe, expect, it } from "vitest";
import { decide, evaluate, passes, type Evaluation, type LabelStats } from "./evaluate";
import { FEATURE_LENGTH, assignSides, toFeatures } from "./features";
import { HAND_POINTS, LABELS, type Hand, type Label, type Point3, type Sample, type Side } from "./hands";
import { Knn } from "./knn";
import { SignRecognizer } from "./recognizer";

/** A made-up hand: point i sits at (i, i², i/2) × `scale` + `offset`, so every point differs. */
function hand(side: Side, opts: { scale?: number; offset?: Point3; score?: number; bend?: number } = {}): Hand {
  const { scale = 0.01, offset = { x: 0.3, y: 0.4, z: 0 }, score = 0.9, bend = 0 } = opts;
  const points = Array.from({ length: HAND_POINTS }, (_, i) => ({
    x: offset.x + scale * i,
    y: offset.y + scale * (i * i * 0.1 + bend * i),
    z: offset.z + scale * i * 0.5,
  }));
  return { side, score, points };
}

const close = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - (b[i] ?? 0)) < 1e-9);

describe("toFeatures", () => {
  it("always has the same length, even with no hands", () => {
    expect(toFeatures([])).toHaveLength(FEATURE_LENGTH);
    expect(toFeatures([hand("left")])).toHaveLength(FEATURE_LENGTH);
    expect(toFeatures([hand("left"), hand("right")])).toHaveLength(FEATURE_LENGTH);
    expect(toFeatures([]).every((v) => v === 0)).toBe(true);
  });

  it("doesn't change when the hands move or get closer to the camera", () => {
    const near = toFeatures([hand("left"), hand("right", { offset: { x: 0.6, y: 0.4, z: 0 } })]);
    const far = toFeatures([
      hand("left", { scale: 0.005, offset: { x: 0.1, y: 0.2, z: 0 } }),
      hand("right", { scale: 0.005, offset: { x: 0.25, y: 0.2, z: 0 } }), // same layout, half size
    ]);
    expect(close(near, far)).toBe(true);
  });

  it("doesn't depend on the order the tracker lists the hands", () => {
    const l = hand("left");
    const r = hand("right", { offset: { x: 0.6, y: 0.4, z: 0 } });
    expect(toFeatures([l, r])).toEqual(toFeatures([r, l]));
  });

  it("different hand shapes give different features", () => {
    expect(close(toFeatures([hand("left")]), toFeatures([hand("left", { bend: 2 })]))).toBe(false);
  });
});

describe("assignSides", () => {
  it("two hands called 'left': the more confident keeps it, the other takes 'right'", () => {
    const sure = hand("left", { score: 0.95 });
    const unsure = hand("left", { score: 0.6 });
    expect(assignSides([unsure, sure])).toEqual({ left: sure, right: unsure });
  });

  it("a missing hand is null", () => {
    const r = hand("right");
    expect(assignSides([r])).toEqual({ left: null, right: r });
  });
});

describe("Knn", () => {
  const knn = new Knn(
    [
      { label: "rat", features: [0, 0] },
      { label: "rat", features: [0.1, 0] },
      { label: "rat", features: [0, 0.1] },
      { label: "ox", features: [5, 5] },
      { label: "ox", features: [5.1, 5] },
      { label: "ox", features: [5, 5.1] },
    ],
    3,
  );

  it("picks the nearest group", () => {
    expect(knn.classify([0.05, 0.05])).toEqual({ label: "rat", confidence: 1 });
    expect(knn.classify([4.9, 4.9]).label).toBe("ox");
  });

  it("probabilities are vote shares that add up to 1", () => {
    const probs = new Knn(knn["examples"], 6).predict([0, 0]);
    expect(probs).toHaveLength(LABELS.length);
    expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(probs[LABELS.indexOf("rat")]).toBeCloseTo(0.5);
  });

  it("with no examples, every probability is 0", () => {
    expect(new Knn([]).predict([1, 2]).every((p) => p === 0)).toBe(true);
  });
});

describe("evaluate", () => {
  /** `n` frames of `label` in `round`: each label gets its own bend, so labels are separable. */
  const frames = (label: Label, round: number, n: number, hands = 2): Sample[] =>
    Array.from({ length: n }, (_, i) => ({
      label,
      round,
      hands: [
        hand("left", { bend: LABELS.indexOf(label) * 3 + i * 0.001 }),
        hand("right", { bend: LABELS.indexOf(label) * 3, offset: { x: 0.6, y: 0.4, z: 0 } }),
      ].slice(0, hands),
    }));

  it("separable signs: a diagonal confusion table and 100% accuracy", () => {
    const samples = [...frames("rat", 1, 6), ...frames("ox", 1, 6), ...frames("rat", 2, 4), ...frames("ox", 2, 4)];
    const result = evaluate(samples);
    expect(result.accuracy).toBe(1);
    const rat = LABELS.indexOf("rat");
    const ox = LABELS.indexOf("ox");
    expect(result.confusion[rat]![rat]).toBe(4);
    expect(result.confusion[rat]![ox]).toBe(0);
    expect(result.perLabel[rat]).toMatchObject({ tested: 4, correct: 4, accuracy: 1, bothHandsRate: 1 });
    expect(passes(result.perLabel[rat]!)).toBe(true);
  });

  it("frames with no hands count against bothHandsRate, not as wrong guesses", () => {
    const samples = [...frames("rat", 1, 6), ...frames("rat", 2, 3), ...frames("rat", 2, 1, 0)];
    const rat = evaluate(samples).perLabel[LABELS.indexOf("rat")]!;
    expect(rat).toMatchObject({ tested: 3, correct: 3, bothHandsRate: 0.75 });
    expect(passes(rat)).toBe(false); // accurate, but a hand went missing too often
  });

  it("only trains on the train round", () => {
    // Round 1 has only rat, so round 2's ox frames can't be classified as ox.
    const result = evaluate([...frames("rat", 1, 6), ...frames("ox", 2, 4)]);
    expect(result.perLabel[LABELS.indexOf("ox")]!.accuracy).toBe(0);
  });
});

describe("decide", () => {
  const withPassing = (n: number): Evaluation => ({
    confusion: [],
    accuracy: 0,
    perLabel: LABELS.map((label, i): LabelStats => ({
      label,
      tested: 10,
      correct: i < n ? 10 : 0,
      accuracy: i < n ? 1 : 0,
      bothHandsRate: 1,
    })),
  });

  it("11–12 signs pass: landmarks only; 8–10: with fixes; fewer: image model", () => {
    expect(decide(withPassing(12))).toEqual({ decision: "landmarks", passed: 12 });
    expect(decide(withPassing(11)).decision).toBe("landmarks");
    expect(decide(withPassing(10)).decision).toBe("landmarks-with-fixes");
    expect(decide(withPassing(8)).decision).toBe("landmarks-with-fixes");
    expect(decide(withPassing(7)).decision).toBe("image-model");
  });
});

describe("SignRecognizer", () => {
  const pose = (bend: number) => [hand("left", { bend }), hand("right", { bend, offset: { x: 0.6, y: 0.4, z: 0 } })];
  const examples = (label: Label, bend: number) =>
    Array.from({ length: 5 }, (_, i) => ({ label, features: toFeatures(pose(bend + i * 0.01)) }));
  const knn = new Knn([...examples("rat", 0), ...examples("ox", 3), ...examples("none", 8)]);
  const recognizer = () => new SignRecognizer(knn, { fastHoldMs: 150, slowHoldMs: 400 });

  it("locks a sign once it's held, then not again while it's still held", () => {
    const r = recognizer();
    expect(r.update(pose(0), 0)).toMatchObject({ guess: "rat", confidence: 1, locked: null });
    expect(r.update(pose(0), 100).locked).toBeNull();
    expect(r.update(pose(0), 150).locked).toBe("rat");
    expect(r.update(pose(0), 300).locked).toBeNull();
  });

  it("no hands or 'none' never lock, and let the same sign lock again", () => {
    const r = recognizer();
    r.update(pose(0), 0);
    expect(r.update(pose(0), 150).locked).toBe("rat");
    expect(r.update([], 200)).toEqual({ guess: null, confidence: 0, locked: null });
    expect(r.update(pose(8), 250).guess).toBe("none");
    expect(r.update(pose(8), 900).locked).toBeNull();
    r.update(pose(0), 1000);
    expect(r.update(pose(0), 1150).locked).toBe("rat");
  });

  it("an unsure guess counts as no sign", () => {
    const r = new SignRecognizer(knn, { threshold: 1.01 });
    r.update(pose(0), 0);
    expect(r.update(pose(0), 1000).locked).toBeNull();
  });

  it("with no training data it never guesses", () => {
    expect(new SignRecognizer(new Knn([])).update(pose(0), 0)).toEqual({ guess: null, confidence: 0, locked: null });
  });
});
