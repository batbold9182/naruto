import type { Chapter, Stage } from "../../types";

// Practice fights for the Academy's lessons (frontend/src/academy). They run like story stages, but aren't
// part of the story: always open, no rewards, and not counted as progress.

const practice = (stage: Pick<Stage, "id" | "title" | "description" | "opponent" | "ai">): Stage => ({
  ...stage,
  background: "academy",
  dialogue: { before: [], after: [] },
  requires: [],
});

export const ACADEMY: Chapter = {
  id: "academy",
  title: "Academy",
  stages: [
    practice({
      id: "academy-signs",
      title: "Practice: first jutsus",
      description: "A training dummy that never hits back. Knock it over with Kunai Throw and Shuriken Barrage.",
      opponent: { kind: "dummy", name: "Training Dummy", maxHp: 70 }, // 3 Kunai and 1 Shuriken
      ai: { signMs: 0, mistakeChance: 0, smartness: 0, passive: true },
    }),
    practice({
      id: "academy-guards",
      title: "Practice: dodge and block",
      description: "A classmate who throws slowly. Watch their signs, guard, then hit back.",
      opponent: { kind: "character", characterId: "genin", maxHp: 120 },
      ai: { signMs: 900, mistakeChance: 0, smartness: 0 },
    }),
  ],
};
