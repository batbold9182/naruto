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

export interface ClientToServerEvents {
  selectCharacter: (payload: { characterId: string }) => void;
  signLocked: (payload: { sign: Sign; clientTs: number }) => void;
  castRequest: (payload: { jutsuId: string }) => void;
  /** Start a story battle against the stage's computer opponent. */
  startBattle: (payload: { stageId: string }) => void;
  /** Leave the current battle (retreat). No-op outside a battle. */
  leaveBattle: () => void;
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
}
