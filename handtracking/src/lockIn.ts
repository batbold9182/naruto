import type { Sign } from "@naruto/shared";
import type { Agreement } from "./combine";

export interface LockInOptions {
  /** Hold time when both models agree. */
  fastHoldMs: number;
  /** Hold time when only one model is confident. */
  slowHoldMs: number;
}

const DEFAULTS: LockInOptions = { fastHoldMs: 150, slowHoldMs: 400 };

/**
 * Turns a noisy per-frame prediction stream into discrete sign events.
 * Time-based (ms), so it behaves the same at any frame rate.
 */
export class SignLockIn {
  private readonly opts: LockInOptions;
  private candidate: Sign | null = null;
  private candidateSince = 0;
  private lastLocked: Sign | null = null;

  constructor(opts: Partial<LockInOptions> = {}) {
    this.opts = { ...DEFAULTS, ...opts };
  }

  /** Feed one frame. Returns the sign if it locked in on this frame, else null. */
  update(sign: Sign | null, agreement: Agreement, nowMs: number): Sign | null {
    if (sign !== this.candidate) {
      this.candidate = sign;
      this.candidateSince = nowMs;
    }

    if (sign === null) {
      // Passing through "no sign" allows the same sign to lock again.
      this.lastLocked = null;
      return null;
    }

    if (sign === this.lastLocked) return null;

    const hold = agreement === "both" ? this.opts.fastHoldMs : this.opts.slowHoldMs;
    if (nowMs - this.candidateSince >= hold) {
      this.lastLocked = sign;
      return sign;
    }
    return null;
  }

  reset(): void {
    this.candidate = null;
    this.lastLocked = null;
  }
}
