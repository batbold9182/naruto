// What the lessons teach, read from the game data so the text can't drift from the rules. Pure, so it's testable.
import {
  BEATS,
  CASTABLE_JUTSUS,
  CHARACTERS,
  DODGE_BOOST,
  FUSIONS,
  JUTSU_BY_ID,
  SIGN_KEYS,
  fusionChakra,
  jutsusFor,
  type Character,
  type Element,
  type Jutsu,
  type Sign,
} from "@naruto/shared";

const KEY_BY_SIGN = new Map(Object.entries(SIGN_KEYS).map(([key, sign]) => [sign, key]));

/** A jutsu's signs, each with the key that makes it. */
export function signKeys(jutsu: Jutsu): { sign: Sign; key: string }[] {
  return jutsu.signs.map((sign) => ({ sign, key: KEY_BY_SIGN.get(sign) ?? "?" }));
}

export interface ElementRow {
  element: Element;
  beats: Element;
  losesTo: Element;
}

/** The counter wheel, in order: each element beats the next row's, and the last beats the first. */
export function elementRows(): ElementRow[] {
  return Object.entries(BEATS).map(([element, beats], i, all) => ({
    element: element as Element,
    beats,
    losesTo: all.at(i - 1)![0] as Element,
  }));
}

export interface FusionRow {
  a: Element;
  b: Element;
  name: string;
  power: number;
  /** Characters with jutsus of both elements. */
  who: Character[];
}

/** Every fusion, strongest first. */
export function fusionRows(): FusionRow[] {
  const canUse = (c: Character, element: Element) => jutsusFor(c).some((j) => j.element === element);
  return FUSIONS.map(({ a, b, result }) => {
    const jutsu = JUTSU_BY_ID.get(result);
    const who = CHARACTERS.filter((c) => canUse(c, a) && canUse(c, b));
    return { a, b, name: jutsu?.name ?? result, power: jutsu?.power ?? 0, who };
  }).sort((x, y) => y.power - x.power);
}

/** The share of full chakra a fusion takes, in percent: the lowest and highest over the characters who can fuse. */
export function fusionShare(): { min: number; max: number } {
  const fusers = new Set(fusionRows().flatMap((row) => (row.power > 0 ? row.who : [])));
  const shares = [...fusers].map((c) => Math.round((fusionChakra(c) / c.maxChakra) * 100));
  return { min: Math.min(...shares), max: Math.max(...shares) };
}

export interface GuardRow {
  jutsu: Jutsu;
  stops: string;
  seconds: number;
}

function stops({ guard }: Jutsu): string {
  if (!guard) return "";
  if (guard.kind === "dodge")
    return `One hit of any size. Your next attack is ${Math.round((DODGE_BOOST - 1) * 100)}% stronger`;
  if (guard.kind === "decoy") return `Up to ${guard.absorbs} damage of one hit`;
  const double = guard.doubleAgainst ? ` (${guard.absorbs * 2} against ${guard.doubleAgainst})` : "";
  return `Up to ${guard.absorbs} damage${double}`;
}

/** Every guard that can be cast. */
export function guardRows(): GuardRow[] {
  return CASTABLE_JUTSUS.filter((j) => j.guard).map((jutsu) => ({
    jutsu,
    stops: stops(jutsu),
    seconds: (jutsu.guard?.durationMs ?? 0) / 1000,
  }));
}
