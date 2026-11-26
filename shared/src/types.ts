// Core game types. Data lives in ./data, logic in ./rules.
import type { Element } from "./data/elements";
import type { Sign } from "./data/signs";

export type { Element } from "./data/elements";
export type { Sign } from "./data/signs";

/** An element a character can be born with ("none" is not a nature). */
export type ChakraNature = Exclude<Element, "none">;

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
