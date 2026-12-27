// Records one hand sign: time to form it, then a short recording. Pure (fed one tracked frame at a time), so it's
// testable without a camera.
import type { Hand, Label, Sample } from "@naruto/handtracking";

/** Time to look at the picture and form the sign. */
export const READY_MS = 5000;
export const RECORD_MS = 2000;
/** Frames kept per sign. More didn't help on the stage 0 samples (model/README.md), and these have to fit in localStorage. */
export const FRAMES_PER_SIGN = 40;
/** The least to learn a sign from. A slow camera records for longer than RECORD_MS to get there. */
export const MIN_FRAMES = 15;
/** A take needs hands in at least this share of its frames. */
const MIN_SEEN = 0.6;

export interface Take {
  label: Label;
  /** False: the camera hardly saw any hands, so the take is thrown away. */
  ok: boolean;
  samples: Sample[];
}

export interface RecorderView {
  label: Label;
  phase: "ready" | "recording";
  msLeft: number;
}

/** `count` items spread evenly over `items`. */
function spread<T>(items: readonly T[], count: number): T[] {
  if (items.length <= count) return [...items];
  return Array.from({ length: count }, (_, i) => items[Math.floor((i * items.length) / count)]!);
}

export class SignRecorder {
  private label: Label | null = null;
  private startedAt = 0;
  private frames: (readonly Hand[])[] = [];

  start(label: Label, now: number): void {
    this.label = label;
    this.startedAt = now;
    this.frames = [];
  }

  stop(): void {
    this.label = null;
  }

  view(now: number): RecorderView | null {
    if (!this.label) return null;
    const recordAt = this.startedAt + READY_MS;
    return now < recordAt
      ? { label: this.label, phase: "ready", msLeft: recordAt - now }
      : { label: this.label, phase: "recording", msLeft: Math.max(0, recordAt + RECORD_MS - now) };
  }

  /** Feed one tracked frame. Returns the take when it's done, else null. */
  update(hands: readonly Hand[], now: number): Take | null {
    const { label } = this;
    const elapsed = now - this.startedAt - READY_MS;
    if (!label || elapsed < 0) return null;
    this.frames.push(hands);
    if (elapsed < RECORD_MS || this.frames.length < MIN_FRAMES) return null;

    this.label = null;
    const seen = this.frames.filter((h) => h.length > 0);
    // Resting hands ("none") may be out of view.
    const ok = label === "none" || seen.length >= this.frames.length * MIN_SEEN;
    const kept = ok ? spread(label === "none" ? this.frames : seen, FRAMES_PER_SIGN) : [];
    return { label, ok, samples: kept.map((h) => ({ label, round: 1, hands: h as Hand[] })) };
  }
}
