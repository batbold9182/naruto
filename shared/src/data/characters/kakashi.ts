import { defineCharacter } from "./define";

export const kakashi = defineCharacter(
  {
    id: "kakashi",
    name: "Kakashi Hatake",
    natures: ["lightning", "fire", "water", "earth", "wind"],
    maxHp: 100,
    hpRegenPerSec: 1,
    maxChakra: 80,
    chakraRegenPerSec: 8,
  },
  // Signature jutsus — only Kakashi Hatake can cast these.
  [
    {
      id: "raikiri",
      name: "Lightning Blade",
      romaji: "Raikiri",
      element: "lightning",
      signs: ["ox", "hare", "monkey", "boar"],
      chakraCost: 45,
      power: 75,
      cooldownMs: 5000,
      effect: "raikiri",
    },
    {
      id: "tsuiga",
      name: "Earth Release: Tracking Fang",
      romaji: "Doton: Tsuiga no Jutsu",
      element: "earth",
      signs: ["boar", "dog", "bird", "monkey", "ram"],
      chakraCost: 35,
      power: 50,
      cooldownMs: 4000,
      effect: "tsuiga",
    },
  ],
);
