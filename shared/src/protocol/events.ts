import type { Sign } from "../types";

/** playerId used for the computer opponent in story battles. */
export const BOT_PLAYER_ID = "bot";

export interface PlayerSnapshot {
  characterId: string | null;
  hp: number;
  maxHp: number;
  chakra: number;
  maxChakra: number;
  /** Respawning after HP hit 0 — can't sign or cast. */
  knockedOut: boolean;
  /** On fire from a burn (Amaterasu): the arena draws flames on them. */
  burning: boolean;
  /** Jutsu ids of the guards that are up (a wall or Clone, and Substitution): the arena draws them. */
  guards: readonly string[];
}

/**
 * Test switches for development. Only a server started with `--cheats` (npm run dev:server:cheats) listens
 * for them, and never in production. All off in normal play.
 */
export interface DevCheats {
  /** Hits still land (and show), but take no HP and start no burn. */
  godMode: boolean;
  /** Casting costs no chakra. */
  freeChakra: boolean;
  /** No cooldowns. */
  noCooldowns: boolean;
  /** Story opponents don't weave or attack. */
  passiveOpponent: boolean;
  /** Story opponents' HP stops at 1: hits and burns still show, but they never go down. */
  undyingOpponent: boolean;
}

export const NO_CHEATS: Readonly<DevCheats> = {
  godMode: false,
  freeChakra: false,
  noCooldowns: false,
  passiveOpponent: false,
  undyingOpponent: false,
};

export interface ClientToServerEvents {
  selectCharacter: (payload: { characterId: string }) => void;
  signLocked: (payload: { sign: Sign; clientTs: number }) => void;
  castRequest: (payload: { jutsuId: string }) => void;
  /** Start a story battle against the stage's computer opponent. */
  startBattle: (payload: { stageId: string }) => void;
  /** The battle screen closed (retreat, or the battle is over). No-op outside a battle. */
  leaveBattle: () => void;
  /** The Dojo screen opened: join the free-for-all. No-op during a battle. */
  enterDojo: () => void;
  /** The Dojo screen closed: other players can't hit you any more. No-op outside the dojo. */
  leaveDojo: () => void;
  /** Dev only: change some cheats (an empty object just asks for the current ones). Ignored without --cheats. */
  devCheats: (payload: Partial<DevCheats>) => void;
}

/** An attack reached its target. HP is already updated; stateSync / opponentState follow. */
export interface HitLanded {
  byPlayerId: string;
  targetId: string;
  jutsuId: string;
  /** HP the target lost, after counters and guards. */
  damage: number;
  /** The target's HP after the hit. */
  hp: number;
  knockedOut: boolean;
  /** The attack countered the target's last element. */
  counter: boolean;
  /** Damage the target's guard (a wall or Clone) took. */
  absorbed: number;
  /** The target dodged it (Substitution): no damage, and their next attack is stronger. */
  dodged: boolean;
}

export interface ServerToClientEvents {
  welcome: (payload: { playerId: string; serverId: string }) => void;
  signAccepted: (payload: { sign: Sign }) => void;
  signRejected: (payload: { sign: Sign; reason: string }) => void;
  /** A cast went off. If it's an attack it's now in the air; hitLanded follows after HIT_DELAY_MS if it connects. */
  castResolved: (payload: {
    playerId: string;
    jutsuId: string;
    /** Present when this cast fused with the previous one. */
    fusedFrom?: [string, string];
    /** Present when a dodge just before made this attack stronger. */
    boosted?: true;
    serverTs: number;
  }) => void;
  castRejected: (payload: { jutsuId: string; reason: string }) => void;
  stateSync: (payload: PlayerSnapshot) => void;
  /** Sent to the player who was hit and to the one who hit them. */
  hitLanded: (payload: HitLanded) => void;

  // ---- Story battles ----
  battleStarted: (payload: { stageId: string; opponent: PlayerSnapshot }) => void;
  battleRejected: (payload: { stageId: string; reason: string }) => void;
  /** The computer opponent's HP/chakra changed. */
  opponentState: (payload: PlayerSnapshot) => void;
  /** The computer opponent locked in a sign (so the player can read the attack coming). */
  opponentSign: (payload: { sign: Sign }) => void;
  battleEnded: (payload: { stageId: string; won: boolean }) => void;

  // ---- Dev ----
  /** Reply to devCheats: the cheats now on for this player (only from a server started with --cheats). */
  devCheatsState: (payload: DevCheats) => void;
}
