import { defineCharacter } from "./define";

export const sasuke = defineCharacter(
  {
    id: "sasuke",
    name: "Sasuke Uchiha",
    natures: ["fire", "lightning"],
    maxHp: 250,
    hpRegenPerSec: 1,
    maxChakra: 100,
    chakraRegenPerSec: 7.5,
  },
  // Signature jutsus — only Sasuke Uchiha can cast these.
  [
    {
      id: "chidori",
      name: "Chidori",
      romaji: "Chidori",
      element: "lightning",
      signs: ["ox", "hare", "monkey"],
      chakraCost: 25,
      power: 45,
      cooldownMs: 4000,
      effect: "chidori",
    },
    {
      id: "hosenka",
      name: "Phoenix Flower Jutsu",
      romaji: "Katon: Hōsenka no Jutsu",
      element: "fire",
      signs: ["rat", "tiger", "dog", "ox", "hare", "tiger"],
      chakraCost: 45,
      power: 85,
      cooldownMs: 6000,
      effect: "hosenka",
    },
  ],
);
