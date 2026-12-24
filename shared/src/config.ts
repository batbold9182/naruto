// Game timing constants. All values in milliseconds.

/** Faster than this between two signs is rejected as non-human. */
export const MIN_SIGN_INTERVAL_MS = 80;

/** A sign sequence resets if no new sign arrives within this time. */
export const SEQUENCE_TIMEOUT_MS = 2000;

/** Longest sign sequence kept in the buffer. */
export const MAX_SEQUENCE_LENGTH = 8;

/** To fuse, the second jutsu's first sign must come within this time of the first cast. Finishing it may take longer. */
export const FUSION_WINDOW_MS = 1500;

/** After HP hits 0 the player can't act for this long, then respawns at full HP/chakra. */
export const KO_RESPAWN_MS = 3000;

// ---- Combat ----------------------------------------------------------------

/** An attack lands this long after it's cast, so the target can still guard. The arena times its animations to it. */
export const HIT_DELAY_MS = 800;

/** Damage multiplier for the next attack after dodging a hit (Substitution). */
export const DODGE_BOOST = 1.25;

/** Damage multiplier when the attack's element beats the target's last-used element. */
export const COUNTER_MULTIPLIER = 1.5;
