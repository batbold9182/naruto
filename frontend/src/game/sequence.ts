// Pure client-side sign-sequence rules (the server re-checks everything).
import { MAX_SEQUENCE_LENGTH, SEQUENCE_TIMEOUT_MS, type Sign } from "@naruto/shared";

export function isSequenceExpired(lastSignAt: number, now: number): boolean {
  return now - lastSignAt > SEQUENCE_TIMEOUT_MS;
}

/** Adds `sign`, starting fresh if the previous sign timed out, keeping at most MAX_SEQUENCE_LENGTH. */
export function nextSequence(prev: readonly Sign[], lastSignAt: number, sign: Sign, now: number): Sign[] {
  const base = isSequenceExpired(lastSignAt, now) ? [] : prev;
  return [...base, sign].slice(-MAX_SEQUENCE_LENGTH);
}
