// Plays story fights between the computer opponent and a simulated player, as fast as the computer can, to see how
// balanced the numbers are. It runs the real StoryBattle and the real Bot (for both sides) on a made-up clock.
import {
  BOT_PLAYER_ID,
  CHARACTER_BY_ID,
  STAGES,
  STARTER_CHARACTER_IDS,
  type Character,
  type HitLanded,
  type Stage,
  type StageAi,
} from "@naruto/shared";
import { Bot } from "../ai/Bot";
import { lookAt } from "../ai/view";
import { Player } from "../game/Player";
import type { GameSocket } from "../net/types";
import { CombatSync } from "../rooms/combatSync";
import type { Member } from "../rooms/Room";
import { BATTLE_TICK_MS, StoryBattle } from "../rooms/StoryBattle";

/** A fight longer than this counts as unfinished. */
const MAX_FIGHT_MS = 180_000;

const PLAYER_ID = "player";

export interface Profile {
  name: string;
  ai: StageAi;
}

const KEYBOARD: StageAi = { signMs: 300, mistakeChance: 0.05, smartness: 0.7 };
/** The webcam needs time to recognize each sign. */
const WEBCAM: StageAi = { ...KEYBOARD, signMs: 800 };
/** How often a player who guards sees an attack coming. */
const GUARDING_READS = 0.6;

/** Simulated players. They choose equally well; the guarding ones also answer attacks with a guard. */
export const PROFILES: readonly Profile[] = [
  { name: "Keyboard, only attacking", ai: KEYBOARD },
  { name: "Keyboard, guarding", ai: { ...KEYBOARD, reads: GUARDING_READS } },
  { name: "Webcam, only attacking", ai: WEBCAM },
  { name: "Webcam, guarding", ai: { ...WEBCAM, reads: GUARDING_READS } },
];

export interface SideStats {
  casts: number;
  /** Attacks that arrived, including the ones the other side blocked or dodged. */
  hits: number;
  /** Attacks from the other side that this side's guards blocked (at least partly) or dodged. */
  avoided: number;
  fusions: number;
}

export interface FightResult {
  /** null: nobody won in time. */
  winner: "player" | "opponent" | null;
  durationMs: number;
  player: SideStats;
  opponent: SideStats;
}

export interface StageSummary {
  winRate: number;
  /** Fights nobody won in time. */
  unfinished: number;
  /** Average length of the finished fights. */
  seconds: number;
  /** Average number of hits the winner landed. */
  hitsToWin: number;
  /** Per fight. */
  playerFusions: number;
  opponentFusions: number;
  /** Share of the other side's attacks that were blocked (at least partly) or dodged. */
  playerAvoided: number;
  opponentAvoided: number;
}

/** Random numbers that are the same every run for the same seed (mulberry32). */
export function seededRng(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Who a player most likely fights `stage` with: the character they unlocked last. */
export function playerCharacter(stage: Stage): Character {
  const unlocked = STAGES.slice(0, STAGES.indexOf(stage)).flatMap((s) => s.rewards?.unlockCharacter ?? []);
  const id = unlocked.at(-1) ?? STARTER_CHARACTER_IDS[0];
  const character = id && CHARACTER_BY_ID.get(id);
  if (!character) throw new Error(`no character to play ${stage.id} with`);
  return character;
}

export function simulateFight(stage: Stage, character: Character, ai: StageAi, seed: number): FightResult {
  const stats: Record<"player" | "opponent", SideStats> = {
    player: { casts: 0, hits: 0, avoided: 0, fusions: 0 },
    opponent: { casts: 0, hits: 0, avoided: 0, fusions: 0 },
  };
  const sideOf = (id: string) => (id === BOT_PLAYER_ID ? "opponent" : "player");
  let winner: FightResult["winner"] = null;

  // The battle reports to this instead of a browser.
  const listeners: Record<string, (payload: never) => void> = {
    castResolved: (cast: { playerId: string; fusedFrom?: unknown }) => {
      const side = stats[sideOf(cast.playerId)];
      side.casts++;
      if (cast.fusedFrom) side.fusions++;
    },
    hitLanded: (hit: HitLanded) => {
      stats[sideOf(hit.byPlayerId)].hits++;
      if (hit.dodged || hit.absorbed > 0) stats[sideOf(hit.targetId)].avoided++;
    },
    battleEnded: ({ won }: { won: boolean }) => {
      winner = won ? "player" : "opponent";
    },
  };
  const socket = { id: PLAYER_ID, emit: (event: string, payload: never) => listeners[event]?.(payload) };

  const player = new Player(PLAYER_ID);
  player.useCharacter(character, 0);
  // Separate seeds, so a change to one side doesn't change the other side's luck.
  const playerBot = new Bot(player, ai, 0, seededRng(seed * 2), "human");
  const battle = new StoryBattle(stage, PLAYER_ID, { now: 0, rng: seededRng(seed * 2 + 1) });
  const member: Member = {
    socket: socket as unknown as GameSocket,
    player,
    lastSent: "",
    combat: new CombatSync(),
    room: battle,
  };
  battle.add(member, 0);

  let now = 0;
  while (!battle.isFinished && now < MAX_FIGHT_MS) {
    now += BATTLE_TICK_MS;
    const view = lookAt(battle.opponent, player, battle.hits, now);
    for (const event of playerBot.tick(now, view)) {
      if (event.type === "cast" && event.result.ok) battle.onCast(member, event.result, now);
    }
    battle.tick(now);
  }
  return { winner, durationMs: now, ...stats };
}

export function summarize(fights: readonly FightResult[]): StageSummary {
  const sum = (list: readonly FightResult[], value: (f: FightResult) => number) =>
    list.reduce((total, f) => total + value(f), 0);
  const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b);
  const finished = fights.filter((f) => f.winner !== null);

  return {
    winRate: ratio(fights.filter((f) => f.winner === "player").length, fights.length),
    unfinished: fights.length - finished.length,
    seconds: ratio(
      sum(finished, (f) => f.durationMs / 1000),
      finished.length,
    ),
    hitsToWin: ratio(
      sum(finished, (f) => (f.winner ? f[f.winner].hits : 0)),
      finished.length,
    ),
    playerFusions: ratio(
      sum(fights, (f) => f.player.fusions),
      fights.length,
    ),
    opponentFusions: ratio(
      sum(fights, (f) => f.opponent.fusions),
      fights.length,
    ),
    playerAvoided: ratio(
      sum(fights, (f) => f.player.avoided),
      sum(fights, (f) => f.opponent.hits),
    ),
    opponentAvoided: ratio(
      sum(fights, (f) => f.opponent.avoided),
      sum(fights, (f) => f.player.hits),
    ),
  };
}

/** `fights` fights of `stage`, always with the same seeds, so only a change to the game changes the result. */
export function simulateStage(stage: Stage, profile: Profile, fights: number): StageSummary {
  const character = playerCharacter(stage);
  return summarize(Array.from({ length: fights }, (_, i) => simulateFight(stage, character, profile.ai, i + 1)));
}
