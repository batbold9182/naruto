import type { Hand } from "@naruto/handtracking";
import { beforeEach, describe, expect, it } from "vitest";
import { FRAMES_PER_SIGN, MIN_FRAMES, READY_MS, RECORD_MS, SignRecorder } from "./signRecorder";

const hands: Hand[] = [{ side: "left", score: 1, points: [] }];
const FRAME_MS = 20; // more frames than are kept

let recorder: SignRecorder;
/** Feed frames from `from` up to and including `to`; returns the take that ended, if any. */
function feed(from: number, to: number, see: (t: number) => Hand[] = () => hands) {
  for (let t = from; t <= to; t += FRAME_MS) {
    const take = recorder.update(see(t), t);
    if (take) return take;
  }
  return null;
}

beforeEach(() => {
  recorder = new SignRecorder();
});

describe("SignRecorder", () => {
  it("does nothing until it's started", () => {
    expect(feed(0, 10_000)).toBeNull();
    expect(recorder.view(0)).toBeNull();
  });

  it("gives time to form the sign, then records it", () => {
    recorder.start("tiger", 0);
    expect(recorder.view(1000)).toEqual({ label: "tiger", phase: "ready", msLeft: READY_MS - 1000 });
    feed(0, READY_MS);
    expect(recorder.view(READY_MS + 500)).toEqual({ label: "tiger", phase: "recording", msLeft: RECORD_MS - 500 });

    const take = feed(READY_MS + FRAME_MS, READY_MS + RECORD_MS);
    expect(take).toMatchObject({ label: "tiger", ok: true });
    expect(take!.samples).toHaveLength(FRAMES_PER_SIGN);
    expect(take!.samples.every((s) => s.label === "tiger" && s.hands === hands)).toBe(true);
    expect(recorder.view(READY_MS + RECORD_MS)).toBeNull();
  });

  it("frames from before the recording don't count", () => {
    const early: Hand[] = [];
    recorder.start("ox", 0);
    const take = feed(0, READY_MS + RECORD_MS, (t) => (t < READY_MS ? early : hands));
    expect(take!.samples.some((s) => s.hands === early)).toBe(false);
  });

  it("a slow camera records for longer, until there's enough to learn from", () => {
    recorder.start("tiger", 0);
    let take = null;
    let t = READY_MS;
    for (; !take && t < 60_000; t += 400) take = recorder.update(hands, t);
    expect(take!.samples).toHaveLength(MIN_FRAMES);
    expect(t).toBeGreaterThan(READY_MS + RECORD_MS);
  });

  it("rejects a take where the hands were mostly not seen", () => {
    recorder.start("ox", 0);
    const take = feed(0, READY_MS + RECORD_MS, (t) => (t % 60 === 0 ? hands : []));
    expect(take).toEqual({ label: "ox", ok: false, samples: [] });
  });

  it("only keeps frames with hands for a sign", () => {
    recorder.start("ox", 0);
    const take = feed(0, READY_MS + RECORD_MS, (t) => (t % 80 === 0 ? [] : hands));
    expect(take!.ok).toBe(true);
    expect(take!.samples.every((s) => s.hands.length > 0)).toBe(true);
  });

  it("resting hands may be out of view", () => {
    recorder.start("none", 0);
    expect(feed(0, READY_MS + RECORD_MS, () => [])).toMatchObject({ label: "none", ok: true });
  });

  it("can be stopped", () => {
    recorder.start("rat", 0);
    recorder.stop();
    expect(feed(0, 10_000)).toBeNull();
  });
});
