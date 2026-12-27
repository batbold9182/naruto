// The one place client state lives. The socket, input and webcam write here;
// React components read only the slice they render (so a chakra tick re-renders only the chakra bar).
import type { Character, PlayerSnapshot, Sign } from "@naruto/shared";
import { useStore } from "zustand";
import type { LessonId } from "../academy/lessons";
import { createStore, type StoreApi } from "zustand/vanilla";
import { MAX_EFFECTS, type ArenaEffect, type NewArenaEffect } from "../arena/effects";
import { NO_COMBAT, type CombatView, type GuardView } from "../game/combatView";
import { isSequenceExpired, nextSequence } from "../game/sequence";
import type { BattlePhase, Screen } from "./screens";

export type { BattlePhase, Screen } from "./screens";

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
  /** The full sequence of the player's last cast request (its final sign never sits in `sequence`). */
  castSigns: readonly Sign[];
  /** Newest first. */
  log: readonly LogEntry[];
  camera: CameraStatus;
  cameraError: string | null;
  screen: Screen;
  /** Story battle: countdown (arena loading, input ignored) → fighting. Reset on entering a battle. */
  battlePhase: BattlePhase;
  /** Story stage ids the player has cleared (saved in the browser). */
  clearedStages: readonly string[];
  /** Academy lessons the player has read to the end (saved in the browser). */
  readLessons: readonly LessonId[];
  /** Story battle: the computer opponent's HP/chakra (null until the server starts the battle). */
  opponent: PlayerSnapshot | null;
  /** Story battle: signs the opponent is weaving right now. */
  opponentSequence: readonly Sign[];
  opponentLastSignAt: number;
  /** Story battle: visual effects currently playing in the 2D arena. */
  effects: readonly ArenaEffect[];
  /** Your cooldowns, guards and fusion window, as end times (performance.now clock). */
  combat: CombatView;
  /** Story battle: the guards the opponent has up. */
  opponentGuards: readonly GuardView[];
  /** Story battle: the opponent's latest attack, while it's in the air. */
  incoming: { jutsuId: string; endsAt: number } | null;
  /** Practice fight: how often each goal is done (empty in other fights). */
  goalsDone: readonly number[];
}

export interface GameActions {
  setOnline(online: boolean): void;
  setIdentity(playerId: string, serverId: string): void;
  /** Also clears the current sign sequence. */
  setCharacter(character: Character): void;
  setSnapshot(snapshot: PlayerSnapshot): void;
  setSequence(sequence: readonly Sign[], lastSignAt: number): void;
  /** The sequence matched a jutsu: remember it in `castSigns` and start a fresh one. */
  completeSequence(signs: readonly Sign[], now: number): void;
  /** Clears the sequence if it timed out. */
  expireSequence(now: number): void;
  addLog(text: string, kind?: LogKind): void;
  setCamera(status: CameraStatus, error?: string): void;
  /** Entering a battle screen resets battlePhase to "countdown". */
  navigate(screen: Screen): void;
  /** The countdown finished: the fight starts (no-op outside a battle). */
  startFighting(): void;
  setClearedStages(stageIds: readonly string[]): void;
  /** Marks a stage cleared (no-op if it already is). */
  clearStage(stageId: string): void;
  setReadLessons(lessonIds: readonly LessonId[]): void;
  /** Marks a lesson read (no-op if it already is). */
  readLesson(lessonId: LessonId): void;
  /** A story battle started (or ended, with null): reset opponent state. */
  setOpponent(opponent: PlayerSnapshot | null): void;
  addOpponentSign(sign: Sign, now: number): void;
  clearOpponentSequence(): void;
  /** Queue an arena effect (id is assigned here). Keeps at most MAX_EFFECTS. */
  setCombat(combat: CombatView): void;
  setOpponentGuards(guards: readonly GuardView[]): void;
  setIncoming(incoming: GameState["incoming"]): void;
  setGoalsDone(done: readonly number[]): void;
  addEffect(effect: NewArenaEffect): void;
  removeEffect(id: number): void;
}

export type GameStore = GameState & GameActions;
export type GameStoreApi = StoreApi<GameStore>;

export function createGameStore(): GameStoreApi {
  let nextLogId = 1;
  let nextEffectId = 1;

  return createStore<GameStore>()((set, get) => ({
    online: false,
    playerId: null,
    serverId: null,
    character: null,
    snapshot: null,
    sequence: [],
    lastSignAt: 0,
    castSigns: [],
    log: [],
    camera: "starting",
    cameraError: null,
    screen: { name: "menu" },
    battlePhase: "countdown",
    clearedStages: [],
    readLessons: [],
    opponent: null,
    opponentSequence: [],
    opponentLastSignAt: 0,
    effects: [],
    combat: NO_COMBAT,
    opponentGuards: [],
    incoming: null,
    goalsDone: [],

    setOnline: (online) => set({ online }),
    setIdentity: (playerId, serverId) => set({ playerId, serverId }),
    setCharacter: (character) => set({ character, sequence: [] }),
    setSnapshot: (snapshot) => set({ snapshot }),
    setSequence: (sequence, lastSignAt) => set({ sequence, lastSignAt }),
    completeSequence: (signs, now) => set({ sequence: [], lastSignAt: now, castSigns: signs }),
    expireSequence: (now) => {
      const { sequence, lastSignAt, opponentSequence, opponentLastSignAt } = get();
      if (sequence.length && isSequenceExpired(lastSignAt, now)) set({ sequence: [] });
      if (opponentSequence.length && isSequenceExpired(opponentLastSignAt, now)) set({ opponentSequence: [] });
    },
    addLog: (text, kind = "info") =>
      set((s) => ({ log: [{ id: nextLogId++, text, kind }, ...s.log].slice(0, MAX_LOG_ENTRIES) })),
    setCamera: (camera, error) => set({ camera, cameraError: error ?? null }),
    navigate: (screen) => set(screen.name === "battle" ? { screen, battlePhase: "countdown" } : { screen }),
    startFighting: () => {
      if (get().screen.name === "battle") set({ battlePhase: "fighting" });
    },
    setClearedStages: (clearedStages) => set({ clearedStages }),
    clearStage: (stageId) => {
      if (!get().clearedStages.includes(stageId)) set((s) => ({ clearedStages: [...s.clearedStages, stageId] }));
    },
    setReadLessons: (readLessons) => set({ readLessons }),
    readLesson: (lessonId) => {
      if (!get().readLessons.includes(lessonId)) set((s) => ({ readLessons: [...s.readLessons, lessonId] }));
    },
    setOpponent: (opponent) =>
      set((s) => ({
        opponent,
        // a new battle (or none) starts with an empty trail
        opponentSequence: opponent === null || s.opponent === null ? [] : s.opponentSequence,
      })),
    addOpponentSign: (sign, now) =>
      set((s) => ({
        opponentSequence: nextSequence(s.opponentSequence, s.opponentLastSignAt, sign, now),
        opponentLastSignAt: now,
      })),
    clearOpponentSequence: () => set({ opponentSequence: [] }),
    setCombat: (combat) => set({ combat }),
    setOpponentGuards: (opponentGuards) => set({ opponentGuards }),
    setIncoming: (incoming) => set({ incoming }),
    setGoalsDone: (goalsDone) => set({ goalsDone }),
    addEffect: (effect) =>
      set((s) => ({ effects: [...s.effects, { ...effect, id: nextEffectId++ }].slice(-MAX_EFFECTS) })),
    removeEffect: (id) => set((s) => ({ effects: s.effects.filter((e) => e.id !== id) })),
  }));
}

/** The app's store. Tests create their own with createGameStore(). */
export const gameStore = createGameStore();

/** React hook: `const hp = useGame((s) => s.snapshot?.hp ?? 0)`. Select primitives or stable references. */
export function useGame<T>(selector: (state: GameStore) => T): T {
  return useStore(gameStore, selector);
}
