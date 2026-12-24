import { defineCharacter } from "./define";

export const kakashi = defineCharacter(
  {
    id: "kakashi",
    name: "Kakashi Hatake",
    natures: ["lightning", "fire", "water", "earth", "wind"],
    maxHp: 250,
    hpRegenPerSec: 1,
    maxChakra: 80,
    chakraRegenPerSec: 6,
  },
  // Signature jutsus — only Kakashi Hatake can cast these.
  [
    {
      id: "raikiri",
      name: "Lightning Blade",
      romaji: "Raikiri",
      element: "lightning",
      signs: ["ox", "hare", "monkey", "boar"],
      chakraCost: 35,
      power: 60,
      cooldownMs: 5000,
      effect: "raikiri",
    },
    {
      id: "tsuiga",
      name: "Earth Release: Tracking Fang",
      romaji: "Doton: Tsuiga no Jutsu",
      element: "earth",
      signs: ["boar", "dog", "bird", "monkey", "ram"],
      chakraCost: 45,
      power: 80,
      cooldownMs: 6000,
      effect: "tsuiga",
    },
  ],
);
