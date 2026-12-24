import { defineCharacter } from "./define";

export const naruto = defineCharacter(
  {
    id: "naruto",
    name: "Naruto Uzumaki",
    natures: ["wind"],
    maxHp: 300,
    hpRegenPerSec: 1,
    maxChakra: 150,
    chakraRegenPerSec: 9,
  },
  // Signature jutsus — only Naruto Uzumaki can cast these.
  [
    {
      id: "rasengan",
      name: "Rasengan",
      romaji: "Rasengan",
      element: "none",
      signs: ["ram", "boar", "horse"],
      chakraCost: 25,
      power: 45,
      cooldownMs: 4000,
      effect: "rasengan",
    },
    {
      id: "kage_bunshin",
      name: "Shadow Clone Jutsu",
      romaji: "Kage Bunshin no Jutsu",
      element: "none",
      signs: ["ram", "dog", "ram"],
      chakraCost: 18,
      power: 35,
      cooldownMs: 3000,
      effect: "kage_bunshin",
    },
    {
      id: "rasenshuriken",
      name: "Wind Release: Rasenshuriken",
      romaji: "Fūton: Rasenshuriken",
      element: "wind",
      signs: ["dragon", "bird", "dog", "tiger", "horse"],
      chakraCost: 60,
      power: 100,
      cooldownMs: 9000,
      effect: "rasenshuriken",
    },
  ],
);
