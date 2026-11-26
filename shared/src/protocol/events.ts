import type { Sign } from "../types";

export interface PlayerSnapshot {
  characterId: string | null;
  hp: number;
  maxHp: number;
  chakra: number;
  maxChakra: number;
  /** Respawning after HP hit 0 — can't sign or cast. */
  knockedOut: boolean;
}

export interface ClientToServerEvents {
  selectCharacter: (payload: { characterId: string }) => void;
  signLocked: (payload: { sign: Sign; clientTs: number }) => void;
  castRequest: (payload: { jutsuId: string }) => void;
}

export interface ServerToClientEvents {
  welcome: (payload: { playerId: string; serverId: string }) => void;
  signAccepted: (payload: { sign: Sign }) => void;
  signRejected: (payload: { sign: Sign; reason: string }) => void;
  castResolved: (payload: {
    playerId: string;
    jutsuId: string;
    /** Present when this cast fused with the previous one. */
    fusedFrom?: [string, string];
    damage: number;
    serverTs: number;
  }) => void;
  castRejected: (payload: { jutsuId: string; reason: string }) => void;
  stateSync: (payload: PlayerSnapshot) => void;
  /** Sent to a player who was hit. */
  damaged: (payload: { byPlayerId: string; jutsuId: string; damage: number; hp: number; knockedOut: boolean }) => void;
}
