// The one place client state lives. The socket, input and webcam write here;
// React components read only the slice they render (so a chakra tick re-renders only the chakra bar).
import type { Character, PlayerSnapshot, Sign } from "@naruto/shared";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { isSequenceExpired } from "../game/sequence";

export type LogKind = "ok" | "bad" | "info";

export interface LogEntry {
  id: number;
  text: string;
  kind: LogKind;
}

export type CameraStatus = "starting" | "on" | "off" | "error";

export const MAX_LOG_ENTRIES = 50;

export interface GameState {
  online: boolean;
  playerId: string | null;
  serverId: string | null;
  character: Character | null;
  /** Latest authoritative HP/chakra from the server. */
  snapshot: PlayerSnapshot | null;
  /** Signs made so far in the current sequence (client-side, for display + matching). */
  sequence: readonly Sign[];
  /** performance.now() of the last sign. */
  lastSignAt: number;
  /** Newest first. */
  log: readonly LogEntry[];
  camera: CameraStatus;
  cameraError: string | null;
}

export interface GameActions {
  setOnline(online: boolean): void;
  setIdentity(playerId: string, serverId: string): void;
  /** Also clears the current sign sequence. */
  setCharacter(character: Character): void;
  setSnapshot(snapshot: PlayerSnapshot): void;
  setSequence(sequence: readonly Sign[], lastSignAt: number): void;
  /** Clears the sequence if it timed out. */
  expireSequence(now: number): void;
  addLog(text: string, kind?: LogKind): void;
  setCamera(status: CameraStatus, error?: string): void;
}

export type GameStore = GameState & GameActions;
export type GameStoreApi = StoreApi<GameStore>;

export function createGameStore(): GameStoreApi {
  let nextLogId = 1;

  return createStore<GameStore>()((set, get) => ({
    online: false,
    playerId: null,
    serverId: null,
    character: null,
    snapshot: null,
    sequence: [],
    lastSignAt: 0,
    log: [],
    camera: "starting",
    cameraError: null,

    setOnline: (online) => set({ online }),
    setIdentity: (playerId, serverId) => set({ playerId, serverId }),
    setCharacter: (character) => set({ character, sequence: [] }),
    setSnapshot: (snapshot) => set({ snapshot }),
    setSequence: (sequence, lastSignAt) => set({ sequence, lastSignAt }),
    expireSequence: (now) => {
      const { sequence, lastSignAt } = get();
      if (sequence.length && isSequenceExpired(lastSignAt, now)) set({ sequence: [] });
    },
    addLog: (text, kind = "info") =>
      set((s) => ({ log: [{ id: nextLogId++, text, kind }, ...s.log].slice(0, MAX_LOG_ENTRIES) })),
    setCamera: (camera, error) => set({ camera, cameraError: error ?? null }),
  }));
}

/** The app's store. Tests create their own with createGameStore(). */
export const gameStore = createGameStore();

/** React hook: `const hp = useGame((s) => s.snapshot?.hp ?? 0)`. Select primitives or stable references. */
export function useGame<T>(selector: (state: GameStore) => T): T {
  return useStore(gameStore, selector);
}
