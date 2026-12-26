import { MAX_SEQUENCE_LENGTH, MIN_SIGN_INTERVAL_MS, SEQUENCE_TIMEOUT_MS, type Sign } from "@naruto/shared";
import type { Result } from "./types";

export interface TimedSign {
  sign: Sign;
  ts: number;
}

/** The signs a player has made recently, with human-speed and timeout rules. */
export class SignBuffer {
  private entries: TimedSign[] = [];

  add(sign: Sign, now: number): Result {
    const last = this.entries.at(-1);
    if (last && now - last.ts < MIN_SIGN_INTERVAL_MS) {
      return { ok: false, reason: "too fast" };
    }
    if (last && now - last.ts > SEQUENCE_TIMEOUT_MS) {
      this.entries = [];
    }
    this.entries.push({ sign, ts: now });
    if (this.entries.length > MAX_SEQUENCE_LENGTH) this.entries.shift();
    return { ok: true };
  }

  /** All buffered signs, oldest first. */
  get signs(): Sign[] {
    return this.entries.map((e) => e.sign);
  }

  /** All buffered signs with the time they were made, oldest first. */
  get timed(): readonly TimedSign[] {
    return this.entries;
  }

  /** When the first of the last `count` signs was made: the moment a jutsu of `count` signs was started. */
  startOfLast(count: number): number | undefined {
    return this.entries.at(-count)?.ts;
  }

  clear(): void {
    this.entries = [];
  }
}
