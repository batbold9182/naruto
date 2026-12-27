// Core game types. Data lives in ./data, logic in ./rules.
import type { Element } from "./data/elements";
import type { Sign } from "./data/signs";

export type { Element } from "./data/elements";
export type { Sign } from "./data/signs";

/** An element a character can be born with ("none" is not a nature). */
export type ChakraNature = Exclude<Element, "none">;

/** What a defensive jutsu does while it's up (at most `durationMs`). Rules: server/src/game/Guards.ts. */
export type Guard =
  /** Dodges one hit completely, and makes the next attack stronger (DODGE_BOOST). */
  | { kind: "dodge"; durationMs: number }
  /** Takes up to `absorbs` damage. A decoy is gone after one hit; a shield lasts until it's used up. */
  | {
      kind: "decoy" | "shield";
      absorbs: number;
      durationMs: number;
      /** Takes twice as much damage from this element. */
      doubleAgainst?: Element;
    };

export interface Jutsu {
  id: string;
  name: string;
  /** Japanese name in romaji. */
  romaji: string;
  element: Element;
  /** Empty for fused jutsus, which are only reachable through fusion. */
  signs: readonly Sign[];
  chakraCost: number;
  /** Damage dealt. */
  power: number;
  cooldownMs: number;
  /** Key into the frontend effects registry (and sound file name). */
  effect: string;
  /** Character id for signature jutsus — only that character can cast it. Set by the registry. */
  owner?: string;
  /** Defensive jutsu: casting it puts up this guard. */
  guard?: Guard;
  /**
   * Damage over time (Amaterasu): `damagePerSec` for `durationMs`. The first second lands with the hit
   * (so counters and guards apply to it); the rest ticks at the plain rate. A new burn replaces the old one.
   */
  burn?: { damagePerSec: number; durationMs: number };
}

export interface Character {
  id: string;
  name: string;
  /** Elements this character can use. Non-elemental ("none") jutsus are open to everyone. */
  natures: readonly ChakraNature[];
  maxHp: number;
  hpRegenPerSec: number;
  maxChakra: number;
  chakraRegenPerSec: number;
}

export interface Fusion {
  a: Element;
  b: Element;
  /** Fused jutsu id. */
  result: string;
}

// ---- Story mode ------------------------------------------------------------

/** Who you fight in a stage: a playable character, or a non-character like a training dummy. */
export type StageOpponent =
  /** `maxHp`: less (or more) HP than the playable character, for this stage only. */
  { kind: "character"; characterId: string; maxHp?: number } | { kind: "dummy"; name: string; maxHp: number };

/** Difficulty knobs for the computer opponent (server/src/ai). */
export interface StageAi {
  /** Time the opponent takes per hand sign. Lower = faster. */
  signMs: number;
  /** 0..1 — chance of a wrong sign that breaks its sequence. */
  mistakeChance: number;
  /** 0..1 — how often it picks the best jutsu over a random one. */
  smartness: number;
  /** 0..1 — how often it notices an attack coming (your signs, or a jutsu in the air) and guards if it can. Default 0. */
  reads?: number;
  /** 0..1 — how often it sets up a fusion on purpose. Default 0. */
  fuses?: number;
  /** A dummy never attacks. */
  passive?: boolean;
  /** Jutsu ids it casts in turn, over and over, instead of choosing (practice fights). */
  script?: readonly string[];
}

/** What counts towards a goal. The server checks it on every hit that lands. */
export type GoalEvent =
  /** Your `jutsuId` hits (a fusion too). */
  | { kind: "hit"; jutsuId: string }
  /** Any attack of yours hits with the element bonus. */
  | { kind: "counter" }
  /** You dodge an attack. */
  | { kind: "dodge" }
  /** Your guard takes an attack, or part of it. */
  | { kind: "block" };

/** Something to do in a practice fight. */
export interface Goal {
  text: string;
  /** How many times. */
  times: number;
  on: GoalEvent;
  /** Jutsus (ids) that do it, in order: shown with their signs. */
  show: readonly string[];
}

export interface DialogueLine {
  speaker: string;
  text: string;
}

export interface StageRewards {
  /** Character that becomes playable after clearing the stage. */
  unlockCharacter?: string;
}

export interface Stage {
  id: string;
  title: string;
  /** One line shown on the story map. */
  description: string;
  opponent: StageOpponent;
  ai: StageAi;
  dialogue: { before: readonly DialogueLine[]; after: readonly DialogueLine[] };
  /** Stage ids that must be cleared first. */
  requires: readonly string[];
  rewards?: StageRewards;
  /** Practice: the fight is won when every goal is done, and nobody can be knocked out. */
  goals?: readonly Goal[];
  /** Practice: the character (id) you borrow for this fight. Default: your own. */
  playAs?: string;
  /** Arena background, a file name in backgrounds/ without .png. Default: a random one. */
  background?: string;
}

export interface Chapter {
  id: string;
  title: string;
  stages: readonly Stage[];
}
