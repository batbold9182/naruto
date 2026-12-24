import { defineCharacter } from "./define";

export const gaara = defineCharacter(
  {
    id: "gaara",
    name: "Gaara",
    natures: ["wind", "earth"],
    maxHp: 350, // sand armor
    hpRegenPerSec: 0.5,
    maxChakra: 130,
    chakraRegenPerSec: 7.5,
  },
  // Signature jutsus — only Gaara can cast these.
  [
    {
      id: "sabaku_kyu",
      name: "Sand Coffin",
      romaji: "Sabaku Kyū",
      element: "earth",
      signs: ["tiger", "dragon", "snake"],
      chakraCost: 22,
      power: 40,
      cooldownMs: 3000,
      effect: "sabaku_kyu",
    },
    {
      id: "sabaku_soso",
      name: "Sand Burial",
      romaji: "Sabaku Sōsō",
      element: "earth",
      signs: ["snake", "dragon", "tiger", "dog", "horse"],
      chakraCost: 55,
      power: 90,
      cooldownMs: 8000,
      effect: "sabaku_soso",
    },
  ],
);
