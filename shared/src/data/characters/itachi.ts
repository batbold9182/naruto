import { defineCharacter } from "./define";

export const itachi = defineCharacter(
  {
    id: "itachi",
    name: "Itachi Uchiha",
    natures: ["fire", "water", "wind"],
    maxHp: 90,
    hpRegenPerSec: 1,
    maxChakra: 95,
    chakraRegenPerSec: 9,
  },
  // Signature jutsus — only Itachi Uchiha can cast these. Fire first, then his two Mangekyō techniques,
  // which are strong but expensive: with 95 chakra he can't chain them.
  [
    {
      id: "ryuka",
      name: "Dragon Fire Technique",
      romaji: "Katon: Ryūka no Jutsu",
      element: "fire",
      signs: ["tiger", "ox", "dragon", "hare", "bird"],
      chakraCost: 30,
      power: 50,
      cooldownMs: 3500,
      effect: "ryuka",
    },
    {
      id: "amaterasu",
      name: "Amaterasu",
      romaji: "Amaterasu",
      element: "fire",
      signs: ["bird", "dragon", "ox", "snake"],
      chakraCost: 70,
      power: 0,
      cooldownMs: 8000,
      effect: "amaterasu",
      burn: { damagePerSec: 20, durationMs: 5000 },
    },
    {
      // Genjutsu: non-elemental, so no element counters it.
      id: "tsukuyomi",
      name: "Tsukuyomi",
      romaji: "Tsukuyomi",
      element: "none",
      signs: ["hare", "monkey", "dragon", "bird"],
      chakraCost: 50,
      power: 65,
      cooldownMs: 7000,
      effect: "tsukuyomi",
    },
  ],
);
