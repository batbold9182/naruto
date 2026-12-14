import type { Sign } from "@naruto/shared";
import type { Hand, Label } from "./hands";
import { LABELS } from "./hands";
import { toFeatures } from "./features";
import type { Knn } from "./knn";
import { SignLockIn, type LockInOptions } from "./lockIn";

export interface RecognizerOptions extends Partial<LockInOptions> {
  /** Below this share of neighbour votes the frame counts as "no sign". */
  threshold: number;
  /** At or above this, the short hold time applies (the long one otherwise). */
  sureAt: number;
}

const DEFAULTS: RecognizerOptions = { threshold: 0.6, sureAt: 0.8 };

export interface Recognition {
  /** The frame's best guess (null: no hands). */
  guess: Label | null;
  confidence: number;
  /** The sign that locked in on this frame, if any. */
  locked: Sign | null;
}

/**
 * Landmarks-only recognizer (stage A): per frame, KNN guess → threshold → SignLockIn.
 * No hands, "none" or an unsure guess all count as "no sign", which also lets the same sign lock again.
 */
export class SignRecognizer {
  private readonly opts: RecognizerOptions;
  private readonly lockIn: SignLockIn;

  constructor(
    private readonly knn: Knn,
    opts: Partial<RecognizerOptions> = {},
  ) {
    this.opts = { ...DEFAULTS, ...opts };
    this.lockIn = new SignLockIn(opts);
  }

  update(hands: readonly Hand[], nowMs: number): Recognition {
    if (hands.length === 0 || this.knn.size === 0) {
      this.lockIn.update(null, "single", nowMs);
      return { guess: null, confidence: 0, locked: null };
    }
    const probs = this.knn.predict(toFeatures(hands));
    let best = 0;
    for (let i = 1; i < probs.length; i++) if ((probs[i] ?? 0) > (probs[best] ?? 0)) best = i;
    const guess = LABELS[best] ?? "none";
    const confidence = probs[best] ?? 0;

    const sign = guess !== "none" && confidence >= this.opts.threshold ? guess : null;
    const locked = this.lockIn.update(sign, confidence >= this.opts.sureAt ? "both" : "single", nowMs);
    return { guess, confidence, locked };
  }

  reset(): void {
    this.lockIn.reset();
  }
}
