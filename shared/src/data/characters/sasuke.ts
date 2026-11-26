import { defineCharacter } from "./define";

export const sasuke = defineCharacter(
  {
    id: "sasuke",
    name: "Sasuke Uchiha",
    natures: ["fire", "lightning"],
    maxHp: 100,
    hpRegenPerSec: 1,
    maxChakra: 100,
    chakraRegenPerSec: 10,
  },
  // Signature jutsus — only Sasuke Uchiha can cast these.
  [
    {
      id: "chidori",
      name: "Chidori",
      romaji: "Chidori",
      element: "lightning",
      signs: ["ox", "hare", "monkey"],
      chakraCost: 35,
      power: 60,
      cooldownMs: 4000,
      effect: "chidori",
    },
    {
      id: "hosenka",
      name: "Phoenix Flower Jutsu",
      romaji: "Katon: Hōsenka no Jutsu",
      element: "fire",
      signs: ["rat", "tiger", "dog", "ox", "hare", "tiger"],
      chakraCost: 30,
      power: 45,
      cooldownMs: 3000,
      effect: "hosenka",
    },
  ],
);
