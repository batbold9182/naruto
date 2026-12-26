import { CHARACTER_BY_ID, STAGES, STAGE_BY_ID, type Character, type Stage, type StageAi } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { PROFILES, playerCharacter, seededRng, simulateFight, simulateStage, summarize } from "./simulate";

const stage = (id: string) => STAGE_BY_ID.get(id) as Stage;
const character = (id: string) => CHARACTER_BY_ID.get(id) as Character;
const perfect: StageAi = { signMs: 200, mistakeChance: 0, smartness: 1 };
const idle: StageAi = { ...perfect, passive: true };

describe("seededRng", () => {
  it("gives the same numbers for the same seed, spread over 0..1", () => {
    const take = (seed: number) => Array.from({ length: 1000 }, seededRng(seed));
    expect(take(1)).toEqual(take(1));
    expect(take(1)).not.toEqual(take(2));
    const numbers = take(3);
    expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...numbers)).toBeLessThan(1);
    expect(numbers.reduce((a, b) => a + b) / 1000).toBeCloseTo(0.5, 1);
  });
});

describe("playerCharacter", () => {
  it("is the character unlocked most recently when the stage opens", () => {
    expect(playerCharacter(STAGES[0]!).id).toBe("genin");
    expect(playerCharacter(stage("ch1-4")).id).toBe("naruto");
    expect(playerCharacter(STAGES.at(-1)!).id).toBe("itachi");
  });
});

describe("simulateFight", () => {
  it("beats the training dummy without being hit", () => {
    const fight = simulateFight(stage("ch1-1"), character("genin"), perfect, 1);
    expect(fight).toMatchObject({ winner: "player", opponent: { hits: 0, casts: 0 } });
    expect(fight.player.hits).toBeGreaterThan(0);
    expect(fight.durationMs).toBeGreaterThan(1000);
  });

  it("a player who does nothing loses", () => {
    expect(simulateFight(stage("ch1-4"), character("genin"), idle, 1).winner).toBe("opponent");
  });

  it("gives up when nobody can win", () => {
    const fight = simulateFight(stage("ch1-1"), character("genin"), idle, 1);
    expect(fight).toMatchObject({ winner: null, durationMs: 180_000 });
  });

  it("the same seed replays the same fight", () => {
    const run = (seed: number) => simulateFight(stage("ch1-6"), character("sasuke"), PROFILES[0]!.ai, seed);
    expect(run(7)).toEqual(run(7));
    expect([1, 2, 3, 4].map(run)).not.toEqual([5, 6, 7, 8].map(run));
  });
});

describe("summarize", () => {
  it("averages the fights", () => {
    const side = { casts: 5, hits: 4, avoided: 1, fusions: 1 };
    const none = { casts: 0, hits: 0, avoided: 0, fusions: 0 };
    expect(
      summarize([
        { winner: "player", durationMs: 10_000, player: side, opponent: { ...side, hits: 6, avoided: 2 } },
        { winner: "opponent", durationMs: 20_000, player: none, opponent: { ...none, hits: 10 } },
        { winner: null, durationMs: 180_000, player: none, opponent: none },
      ]),
    ).toEqual({
      winRate: 1 / 3,
      unfinished: 1,
      seconds: 15, // finished fights only
      hitsToWin: 7, // the winner's hits: 4 and 10
      playerFusions: 1 / 3,
      opponentFusions: 1 / 3,
      playerAvoided: 1 / 16, // of the opponent's hits
      opponentAvoided: 2 / 4,
    });
  });

  it("has no hit or time average when no fight finished", () => {
    const none = { casts: 0, hits: 0, avoided: 0, fusions: 0 };
    const s = summarize([{ winner: null, durationMs: 180_000, player: none, opponent: none }]);
    expect(s).toMatchObject({ winRate: 0, seconds: 0, hitsToWin: 0, playerAvoided: 0 });
  });
});

describe("simulateStage", () => {
  it("a player who guards avoids more attacks than one who only attacks", () => {
    const avoided = (name: string) =>
      simulateStage(
        stage("ch1-5"),
        PROFILES.find((p) => p.name === name)!,
        20,
      ).playerAvoided;
    expect(avoided("Webcam, guarding")).toBeGreaterThan(avoided("Webcam, only attacking"));
  });

  it("is repeatable", () => {
    const run = () => simulateStage(stage("ch1-5"), PROFILES[1]!, 5);
    expect(run()).toEqual(run());
  });
});
