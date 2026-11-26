import { defineCharacter } from "./define";

export const sakura = defineCharacter(
  {
    id: "sakura",
    name: "Sakura Haruno",
    natures: ["earth", "water"],
    maxHp: 100,
    hpRegenPerSec: 2.5, // medical ninjutsu
    maxChakra: 90,
    chakraRegenPerSec: 15,
  },
  // Signature jutsus — only Sakura Haruno can cast these.
  [
    {
      id: "oka_shoten",
      name: "Cherry Blossom Impact",
      romaji: "Ōka Shōten",
      element: "earth",
      signs: ["boar", "dragon", "tiger"],
      chakraCost: 30,
      power: 60,
      cooldownMs: 4000,
      effect: "oka_shoten",
    },
  ],
);
