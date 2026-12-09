import { defineCharacter } from "./define";

export const jiraiya = defineCharacter(
  {
    id: "jiraiya",
    name: "Jiraiya",
    natures: ["fire", "earth", "water", "wind"],
    maxHp: 120,
    hpRegenPerSec: 1.5,
    maxChakra: 110,
    chakraRegenPerSec: 10,
  },
  [
    {
      id: "gamayu_endan",
      name: "Toad Oil Flame Bullet",
      romaji: "Katon: Gamayu Endan",
      element: "fire",
      signs: ["ram", "horse", "monkey", "boar", "tiger"],
      chakraCost: 45,
      power: 75,
      cooldownMs: 5000,
      effect: "gamayu_endan",
    },
    {
      id: "ranjnishigami",
      name: "Wild Lion's Mane Technique",
      romaji: "Ranjishigami no Jutsu",
      element: "none",
      signs: ["ox", "hare", "monkey", "bird"],
      chakraCost: 35,
      power: 50,
      cooldownMs: 4000,
      effect: "ranjishigami",
    },
  ],
);
