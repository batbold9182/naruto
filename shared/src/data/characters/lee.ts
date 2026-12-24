import { defineCharacter } from "./define";

export const lee = defineCharacter(
  {
    id: "lee",
    name: "Rock Lee",
    natures: [], // Lee can't use ninjutsu: taijutsu only
    maxHp: 325,
    hpRegenPerSec: 1,
    maxChakra: 70, // can't mold chakra well, so his moves are cheap
    chakraRegenPerSec: 10.5,
  },
  // Signature jutsus — only Rock Lee can cast these.
  [
    {
      id: "konoha_senpu",
      name: "Leaf Hurricane",
      romaji: "Konoha Senpū",
      element: "none",
      signs: ["horse", "dog", "snake"],
      chakraCost: 18,
      power: 40,
      cooldownMs: 3000,
      effect: "konoha_senpu",
    },
    {
      id: "omote_renge",
      name: "Primary Lotus",
      romaji: "Omote Renge",
      element: "none",
      signs: ["dog", "horse", "bird", "ram"],
      chakraCost: 40,
      power: 70,
      cooldownMs: 6000,
      effect: "omote_renge",
    },
  ],
);
