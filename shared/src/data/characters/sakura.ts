import { defineCharacter } from "./define";

export const sakura = defineCharacter(
  {
    id: "sakura",
    name: "Sakura Haruno",
    natures: ["earth", "water"],
    maxHp: 250,
    hpRegenPerSec: 1, // medical ninjutsu
    maxChakra: 90,
    chakraRegenPerSec: 11,
  },
  // Signature jutsus — only Sakura Haruno can cast these.
  [
    {
      id: "oka_shoten",
      name: "Cherry Blossom Impact",
      romaji: "Ōka Shōten",
      element: "earth",
      signs: ["boar", "dragon", "tiger"],
      chakraCost: 25,
      power: 45,
      cooldownMs: 4000,
      effect: "oka_shoten",
    },
  ],
);
