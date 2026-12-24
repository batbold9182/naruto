import { defineCharacter } from "./define";

export const jiraiya = defineCharacter(
  {
    id: "jiraiya",
    name: "Jiraiya",
    natures: ["fire", "earth", "water", "wind"],
    maxHp: 300,
    hpRegenPerSec: 1,
    maxChakra: 110,
    chakraRegenPerSec: 7.5,
  },
  [
    {
      id: "gamayu_endan",
      name: "Toad Oil Flame Bullet",
      romaji: "Katon: Gamayu Endan",
      element: "fire",
      signs: ["ram", "horse", "monkey", "boar", "tiger"],
      chakraCost: 45,
      power: 80,
      cooldownMs: 6000,
      effect: "gamayu_endan",
    },
    {
      id: "ranjishigami",
      name: "Wild Lion's Mane Technique",
      romaji: "Ranjishigami no Jutsu",
      element: "none",
      signs: ["ox", "hare", "monkey", "bird"],
      chakraCost: 32,
      power: 55,
      cooldownMs: 4000,
      effect: "ranjishigami",
    },
  ],
);
