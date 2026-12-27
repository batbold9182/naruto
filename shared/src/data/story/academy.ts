import type { Chapter, Stage } from "../../types";

// Practice fights for the Academy's lessons (frontend/src/academy). They run like story stages, but aren't
// part of the story: always open, no rewards, and not counted as progress. Each one has goals: doing them all
// wins the fight, and nobody can be knocked out before that.

type Practice = Pick<Stage, "id" | "title" | "description" | "opponent" | "ai" | "playAs"> &
  Required<Pick<Stage, "goals">>;

const practice = (stage: Practice): Stage => ({
  ...stage,
  background: "academy",
  dialogue: { before: [], after: [] },
  requires: [],
});

const DUMMY_AI = { signMs: 0, mistakeChance: 0, smartness: 0, passive: true };

export const ACADEMY: Chapter = {
  id: "academy",
  title: "Academy",
  stages: [
    practice({
      id: "academy-signs",
      title: "Practice: first jutsus",
      description: "A training dummy that never hits back.",
      opponent: { kind: "dummy", name: "Training Dummy", maxHp: 150 },
      ai: DUMMY_AI,
      goals: [
        {
          text: "Throw Kunai at the dummy",
          times: 3,
          on: { kind: "hit", jutsuId: "kunai_throw" },
          show: ["kunai_throw"],
        },
        {
          text: "Throw Shuriken at the dummy",
          times: 2,
          on: { kind: "hit", jutsuId: "shuriken_barrage" },
          show: ["shuriken_barrage"],
        },
      ],
    }),
    practice({
      id: "academy-guards",
      title: "Practice: dodge and block",
      description: "A classmate throws Kunai and Shuriken, slowly. Watch their signs, and guard before it lands.",
      opponent: { kind: "character", characterId: "genin" },
      ai: { signMs: 900, mistakeChance: 0, smartness: 0, script: ["kunai_throw", "shuriken_barrage"] },
      goals: [
        { text: "Dodge an attack", times: 2, on: { kind: "dodge" }, show: ["substitution"] },
        { text: "Block an attack", times: 1, on: { kind: "block" }, show: ["clone"] },
      ],
    }),
    practice({
      id: "academy-elements",
      title: "Practice: counter an element",
      description: "Kakashi attacks with lightning. Wind beats it, so answer each attack with Wind Blade.",
      opponent: { kind: "character", characterId: "kakashi" },
      ai: { signMs: 800, mistakeChance: 0, smartness: 0, script: ["lightning_spear"] },
      playAs: "naruto",
      goals: [{ text: "Hit with the element bonus", times: 2, on: { kind: "counter" }, show: ["wind_blade"] }],
    }),
    practice({
      id: "academy-fusion",
      title: "Practice: make a fusion",
      description: "Earth and water make Mud Flow. Cast the first wall, then start the second one right away.",
      opponent: { kind: "dummy", name: "Training Dummy", maxHp: 300 },
      ai: DUMMY_AI,
      playAs: "sakura",
      goals: [
        {
          text: "Hit the dummy with Mud Flow",
          times: 2,
          on: { kind: "hit", jutsuId: "mud_flow" },
          show: ["earth_wall", "water_wall"],
        },
      ],
    }),
  ],
};
