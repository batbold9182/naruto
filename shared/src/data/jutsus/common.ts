import type { Jutsu } from "../../types";

// NOTE: sign sequences are placeholders — tweak freely.
// Keep them unambiguous per character: `npm test` (data.test.ts) checks this.

/** Usable by any character whose chakra natures include the element ("none" = everyone). */
export const COMMON_JUTSUS: readonly Jutsu[] = [
  {
    id: "fireball",
    name: "Fireball Jutsu",
    romaji: "Katon: Gōkakyū no Jutsu",
    element: "fire",
    signs: ["snake", "ram", "monkey", "boar", "horse", "tiger"],
    chakraCost: 40,
    power: 75,
    cooldownMs: 5000,
    effect: "fireball",
  },
  {
    id: "wind_blade",
    name: "Wind Blade",
    romaji: "Fūton: Kaze no Yaiba",
    element: "wind",
    signs: ["dog", "tiger", "ox", "hare"],
    chakraCost: 20,
    power: 40,
    cooldownMs: 3000,
    effect: "wind_blade",
  },
  {
    id: "water_wall",
    name: "Water Wall",
    romaji: "Suiton: Suijinheki",
    element: "water",
    signs: ["tiger", "snake", "rat", "horse"],
    chakraCost: 20,
    power: 0,
    cooldownMs: 8000,
    effect: "water_wall",
    guard: { kind: "shield", absorbs: 50, durationMs: 5000, doubleAgainst: "fire" },
  },
  {
    id: "lightning_spear",
    name: "Lightning Spear",
    romaji: "Raiton: Ikazuchi no Yari",
    element: "lightning",
    signs: ["bird", "ox", "hare", "monkey"],
    chakraCost: 20,
    power: 40,
    cooldownMs: 3000,
    effect: "lightning_spear",
  },
  {
    id: "earth_wall",
    name: "Earth Wall",
    romaji: "Doton: Doryūheki",
    element: "earth",
    signs: ["tiger", "hare", "boar", "dog"],
    chakraCost: 20,
    power: 0,
    cooldownMs: 8000,
    effect: "earth_wall",
    guard: { kind: "shield", absorbs: 70, durationMs: 5000 },
  },
  {
    id: "clone",
    name: "Clone Jutsu",
    romaji: "Bunshin no Jutsu",
    element: "none",
    signs: ["ram", "snake", "tiger"],
    chakraCost: 10,
    power: 0,
    cooldownMs: 10000,
    effect: "clone",
    // A decoy: the next attack hits the clone instead.
    guard: { kind: "decoy", absorbs: 30, durationMs: 8000 },
  },
];
