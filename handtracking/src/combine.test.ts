import { SIGNS, type Sign } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { combine } from "./combine";

/** One-hot-ish probability vector peaking at `sign`. */
const probs = (sign: Sign, p = 0.9): number[] => {
  const rest = (1 - p) / (SIGNS.length - 1);
  return SIGNS.map((s) => (s === sign ? p : rest));
};

describe("combine", () => {
  it("returns the sign and 'both' when the models agree", () => {
    const r = combine(probs("tiger"), probs("tiger"), 1);
    expect(r.sign).toBe("tiger");
    expect(r.agreement).toBe("both");
    expect(r.confidence).toBeCloseTo(0.9);
  });

  it("trusts the image model when MediaPipe tracking quality is 0", () => {
    const r = combine(probs("ox"), probs("tiger"), 0);
    expect(r.sign).toBe("tiger");
    expect(r.agreement).toBe("single");
  });

  it("returns no sign when blended confidence is below the threshold", () => {
    // Disagreeing models at full quality split the weight 50/50 → ~0.46 each
    const r = combine(probs("ox"), probs("tiger"), 1);
    expect(r.sign).toBeNull();
  });

  it("respects a custom threshold", () => {
    expect(combine(probs("ox"), probs("tiger"), 1, 0.4).sign).not.toBeNull();
  });

  it("clamps tracking quality to 0..1", () => {
    expect(combine(probs("ox"), probs("tiger"), 5)).toEqual(combine(probs("ox"), probs("tiger"), 1));
    expect(combine(probs("ox"), probs("tiger"), -3)).toEqual(combine(probs("ox"), probs("tiger"), 0));
  });
});
