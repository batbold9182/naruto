import type { Chapter } from "../../types";

// Chapter 1 teaches the basics one idea per stage, and every win unlocks the character you beat.
// New players start as the Academy Ninja. Dialogue is placeholder — rewrite freely.
export const chapter1: Chapter = {
  id: "ch1",
  title: "Chapter 1 — The Academy",
  stages: [
    {
      id: "ch1-1",
      title: "First Signs",
      description: "A training dummy. It won't fight back — practise weaving signs.",
      opponent: { kind: "dummy", name: "Training Dummy", maxHp: 100 },
      ai: { signMs: 0, mistakeChance: 0, smartness: 0, passive: true },
      dialogue: {
        before: [
          { speaker: "Instructor", text: "Every jutsu starts with your hands. Weave the signs cleanly." },
          { speaker: "Instructor", text: "Throw a kunai: Tiger, Boar. Then try Shuriken Barrage: Dog, Boar, Tiger." },
        ],
        after: [{ speaker: "Instructor", text: "Not bad. Your hands are faster than I expected." }],
      },
      requires: [],
    },
    {
      id: "ch1-2",
      title: "Sparring Partner",
      description: "Sakura is careful and heals quickly. Learn to keep up the pressure.",
      opponent: { kind: "character", characterId: "sakura", maxHp: 150 },
      ai: { signMs: 550, mistakeChance: 0.25, smartness: 0.2 },
      dialogue: {
        before: [
          { speaker: "Sakura", text: "Don't hold back just because it's practice!" },
          { speaker: "Instructor", text: "Watch her hands. If you can read the signs, you can see the attack coming." },
        ],
        after: [{ speaker: "Sakura", text: "Okay, okay — you win this one. Next time I won't go easy." }],
      },
      requires: ["ch1-1"],
      rewards: { unlockCharacter: "sakura" },
    },
    {
      id: "ch1-3",
      title: "Knucklehead",
      description: "Naruto has more chakra than anyone and never gives up. Don't let the fight drag on.",
      opponent: { kind: "character", characterId: "naruto" },
      ai: { signMs: 550, mistakeChance: 0.2, smartness: 0.35 },
      dialogue: {
        before: [
          { speaker: "Naruto", text: "I'm not losing to anyone today!" },
          { speaker: "Instructor", text: "He can keep casting all day. Use Substitution when a big attack is coming." },
        ],
        after: [{ speaker: "Naruto", text: "Ugh! Next time I'll win for sure!" }],
      },
      requires: ["ch1-2"],
      rewards: { unlockCharacter: "naruto" },
    },
    {
      id: "ch1-4",
      title: "Rival",
      description: "Sasuke uses fire and lightning. Counter his element before he counters yours.",
      opponent: { kind: "character", characterId: "sasuke" },
      ai: { signMs: 500, mistakeChance: 0.12, smartness: 0.5, reads: 0.3 },
      dialogue: {
        before: [
          { speaker: "Sasuke", text: "You've been practising. Let's see if it's enough." },
          { speaker: "Instructor", text: "Fire beats wind. Water beats fire. Know your counters." },
        ],
        after: [{ speaker: "Sasuke", text: "…Fine. But this isn't over." }],
      },
      requires: ["ch1-3"],
      rewards: { unlockCharacter: "sasuke" },
    },
    {
      id: "ch1-5",
      title: "The Sand",
      description: "Gaara hits hard and has a lot of HP. Defend, then strike.",
      opponent: { kind: "character", characterId: "gaara" },
      ai: { signMs: 800, mistakeChance: 0.08, smartness: 0.6, reads: 0.4 },
      dialogue: {
        before: [
          { speaker: "Gaara", text: "Prove that you exist." },
          { speaker: "Instructor", text: "Don't trade blows with him. Defend when you see sand coming." },
        ],
        after: [{ speaker: "Gaara", text: "…Interesting." }],
      },
      requires: ["ch1-4"],
      rewards: { unlockCharacter: "gaara" },
    },
    {
      id: "ch1-6",
      title: "Final Exam",
      description: "Kakashi knows every element. Use everything you've learned — including fusions.",
      opponent: { kind: "character", characterId: "kakashi" },
      ai: { signMs: 800, mistakeChance: 0.05, smartness: 0.8, reads: 0.6, fuses: 0.4 },
      dialogue: {
        before: [
          { speaker: "Kakashi", text: "Final exam. Come at me like you mean to win." },
          { speaker: "Instructor", text: "Two casts close together can fuse. Fire and wind make a storm." },
        ],
        after: [
          { speaker: "Kakashi", text: "You pass. Welcome to the real training." },
          { speaker: "Instructor", text: "Chapter 1 complete." },
        ],
      },
      requires: ["ch1-5"],
      rewards: { unlockCharacter: "kakashi" },
    },
    {
      id: "ch1-7",
      title: "Springtime of Youth",
      description: "Can hard work match, or even surpass, natural talent?",
      opponent: { kind: "character", characterId: "lee" },
      ai: { signMs: 430, mistakeChance: 0.2, smartness: 0.3 },
      dialogue: {
        before: [
          { speaker: "Lee", text: "I will beat geniuses with hard work!" },
          { speaker: "Instructor", text: "Rock Lee's question will be answered in this fight." },
        ],
        after: [
          {
            speaker: "Lee",
            text: "A hero is not one that never fails. He is one who gets up again and again never losing sight of his dreams.",
          },
          { speaker: "Instructor", text: "Well done." },
        ],
      },
      requires: ["ch1-2"],
      rewards: { unlockCharacter: "lee" },
    },
    {
      id: "ch1-8",
      title: "Crimson Eyes in the Mist",
      description: "Test your hand signs against a prodigy whose eyes see through every jutsu",
      opponent: { kind: "character", characterId: "itachi" },
      ai: { signMs: 800, mistakeChance: 0.02, smartness: 0.9, reads: 0.7, fuses: 0.3 },
      dialogue: {
        before: [
          {
            speaker: "Itachi",
            text: "People live their lives bound by what they accept as correct and true. Let us see what your eyes can perceive.",
          },
          {
            speaker: "Instructor",
            text: "Itachi reads your signs while you weave them. Keep a guard ready, and don't let him see what's coming.",
          },
        ],
        after: [
          {
            speaker: "Itachi",
            text: "Every jutsu has weakness... and today, you found an opening.",
          },
          { speaker: "Instructor", text: "Few survive and encounter with Itachi Uchiha." },
        ],
      },
      requires: ["ch1-7"],
      rewards: { unlockCharacter: "itachi" },
    },
    {
      id: "ch1-9",
      title: "The Gallant Toad Sage",
      description: "Face the Legendary Sannin whose unorthodox techniques mask deep wisdom.",
      opponent: { kind: "character", characterId: "jiraiya" },
      ai: { signMs: 950, mistakeChance: 0.05, smartness: 0.85, reads: 0.6, fuses: 0.5 },
      dialogue: {
        before: [
          {
            speaker: "Jiraiya",
            text: "A shinobi is not measured by how he lives, but by what he accomplishes before his death. Show me your resolve!",
          },
          {
            speaker: "Instructor",
            text: "Do not underestimate his eccentric demeanor for he is one of the Legendary Sannin.",
          },
        ],
        after: [
          {
            speaker: "Jiraiya",
            text: "Not bad at all! You've got real guts. Keep walking that path without regret.",
          },
          { speaker: "Instructor", text: "You earned the Toad Sage's respect." },
        ],
      },
      requires: ["ch1-8"],
      rewards: { unlockCharacter: "jiraiya" },
    },
  ],
};
