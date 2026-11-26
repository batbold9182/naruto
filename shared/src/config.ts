// Game timing constants. All values in milliseconds.

/** Faster than this between two signs is rejected as non-human. */
export const MIN_SIGN_INTERVAL_MS = 80;

/** A sign sequence resets if no new sign arrives within this time. */
export const SEQUENCE_TIMEOUT_MS = 2000;

/** Longest sign sequence kept in the buffer. */
export const MAX_SEQUENCE_LENGTH = 8;

/** Max gap between two casts for them to fuse. */
export const FUSION_WINDOW_MS = 1500;

/** After HP hits 0 the player can't act for this long, then respawns at full HP/chakra. */
export const KO_RESPAWN_MS = 3000;
