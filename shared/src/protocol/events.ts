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

/** How a hit landed — shared by castResolved and damaged. */
export interface HitInfo {
  /** The attack countered the target's last element. */
  counter?: boolean;
  /** A guard (wall, clone) reduced the hit. */
  guarded?: boolean;
}

export interface ServerToClientEvents {
  welcome: (payload: { playerId: string; serverId: string }) => void;
  signAccepted: (payload: { sign: Sign }) => void;
  signRejected: (payload: { sign: Sign; reason: string }) => void;
  castResolved: (
    payload: {
      playerId: string;
      jutsuId: string;
      /** Present when this cast fused with the previous one. */
      fusedFrom?: [string, string];
      /** Base power in the dojo; actual damage dealt in a 1v1 battle. */
      damage: number;
      serverTs: number;
    } & HitInfo,
  ) => void;
  castRejected: (payload: { jutsuId: string; reason: string }) => void;
  stateSync: (payload: PlayerSnapshot) => void;
  /** Sent to a player who was hit. */
  damaged: (
    payload: { byPlayerId: string; jutsuId: string; damage: number; hp: number; knockedOut: boolean } & HitInfo,
  ) => void;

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
