// Story data integrity — run after adding or editing chapters/stages.
import { describe, expect, it } from "vitest";
import {
  ACADEMY,
  CASTABLE_JUTSUS,
  CHAPTERS,
  CHARACTERS,
  CHARACTER_BY_ID,
  STAGES,
  STAGE_BY_ID,
  SIGNS,
  STARTER_CHARACTER_IDS,
  JUTSU_BY_ID,
  canUseJutsu,
  clearedStoryStages,
  isAcademyStage,
  isCharacterUnlocked,
  isStageUnlocked,
  nextStage,
  opponentMaxHp,
  opponentName,
  stageUnlockingCharacter,
  unlockedCharacterIds,
} from "../index";

/** The story and the Academy's practice fights. */
const EVERY_STAGE = [...ACADEMY.stages, ...STAGES];

describe("story data", () => {
  it("has unique stage ids", () => {
    const ids = EVERY_STAGE.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every requirement is a real stage that comes earlier", () => {
    const order = new Map(STAGES.map((s, i) => [s.id, i]));
    for (const stage of STAGES) {
      for (const req of stage.requires) {
        expect(STAGE_BY_ID.has(req), `${stage.id} requires ${req}`).toBe(true);
        expect(order.get(req)!, `${stage.id} requires later stage ${req}`).toBeLessThan(order.get(stage.id)!);
      }
    }
  });

  it("at least one stage is open from the start", () => {
    expect(STAGES.some((s) => s.requires.length === 0)).toBe(true);
  });

  it("opponents and rewards reference real characters", () => {
    for (const stage of EVERY_STAGE) {
      if (stage.opponent.kind === "character") {
        expect(CHARACTER_BY_ID.has(stage.opponent.characterId), stage.id).toBe(true);
      } else {
        expect(stage.opponent.maxHp, stage.id).toBeGreaterThan(0);
      }
      const reward = stage.rewards?.unlockCharacter;
      if (reward) expect(CHARACTER_BY_ID.has(reward), `${stage.id} reward`).toBe(true);
    }
  });

  it("AI settings are in range", () => {
    for (const { id, ai } of EVERY_STAGE) {
      expect(ai.mistakeChance, id).toBeGreaterThanOrEqual(0);
      expect(ai.mistakeChance, id).toBeLessThanOrEqual(1);
      expect(ai.smartness, id).toBeGreaterThanOrEqual(0);
      expect(ai.smartness, id).toBeLessThanOrEqual(1);
      for (const skill of [ai.reads ?? 0, ai.fuses ?? 0]) {
        expect(skill, id).toBeGreaterThanOrEqual(0);
        expect(skill, id).toBeLessThanOrEqual(1);
      }
      if (!ai.passive) expect(ai.signMs, id).toBeGreaterThan(0);
    }
  });

  it("dialogue lines have a speaker and text", () => {
    for (const stage of STAGES) {
      for (const line of [...stage.dialogue.before, ...stage.dialogue.after]) {
        expect(line.speaker.trim(), stage.id).not.toBe("");
        expect(line.text.trim(), stage.id).not.toBe("");
      }
    }
  });

  it("signs listed in dialogue are a real jutsu, in the right order", () => {
    const sign = `(?:${SIGNS.join("|")})`;
    const list = new RegExp(`\\b${sign}(?:, ${sign})+\\b`, "gi");
    const jutsus = new Set(CASTABLE_JUTSUS.map((j) => j.signs.join(", ")));
    const lists = EVERY_STAGE.flatMap((s) => [...s.dialogue.before, ...s.dialogue.after])
      .flatMap((line) => line.text.match(list) ?? [])
      .map((text) => text.toLowerCase());
    expect(lists.length).toBeGreaterThan(0);
    expect(lists.filter((text) => !jutsus.has(text))).toEqual([]);
  });

  it("every chapter has stages", () => {
    for (const chapter of CHAPTERS) expect(chapter.stages.length, chapter.id).toBeGreaterThan(0);
  });
});

describe("story rules", () => {
  const stage = (id: string) => STAGE_BY_ID.get(id)!;

  it("isStageUnlocked needs every required stage cleared", () => {
    expect(isStageUnlocked(stage("ch1-1"), new Set())).toBe(true);
    expect(isStageUnlocked(stage("ch1-2"), new Set())).toBe(false);
    expect(isStageUnlocked(stage("ch1-2"), new Set(["ch1-1"]))).toBe(true);
  });

  it("nextStage follows story order", () => {
    expect(nextStage("ch1-1")?.id).toBe("ch1-2");
    expect(nextStage(STAGES.at(-1)!.id)).toBeUndefined();
    expect(nextStage("nope")).toBeUndefined();
  });

  it("opponentName / opponentMaxHp handle dummies and characters", () => {
    expect(opponentName(stage("ch1-1"))).toBe("Training Dummy");
    expect(opponentMaxHp(stage("ch1-1"))).toBe(100);
    expect(opponentMaxHp(stage("ch1-2"))).toBe(150); // weaker than the playable Sakura
    expect(opponentName(stage("ch1-4"))).toBe("Sasuke Uchiha");
    expect(opponentMaxHp(stage("ch1-4"))).toBe(CHARACTER_BY_ID.get("sasuke")!.maxHp);
  });
});

describe("academy", () => {
  it("its practice fights are playable from the start, on the academy background", () => {
    expect(ACADEMY.stages.length).toBeGreaterThan(0);
    for (const stage of ACADEMY.stages) {
      expect(STAGE_BY_ID.get(stage.id), stage.id).toBe(stage);
      expect(isStageUnlocked(stage, new Set()), stage.id).toBe(true);
      expect(stage.background, stage.id).toBe("academy");
    }
  });

  it("isn't part of the story: no chapter, no next stage, no reward, not counted as progress", () => {
    for (const stage of ACADEMY.stages) {
      expect(isAcademyStage(stage.id)).toBe(true);
      expect(STAGES).not.toContain(stage);
      expect(nextStage(stage.id)).toBeUndefined();
      expect(stage.rewards).toBeUndefined();
    }
    expect(isAcademyStage("ch1-1")).toBe(false);
    expect(clearedStoryStages([ACADEMY.stages[0]!.id, "ch1-1"])).toBe(1);
  });
});

describe("practice fights", () => {
  const starter = CHARACTER_BY_ID.get(STARTER_CHARACTER_IDS[0]!)!;

  it("every one has goals with a text and a number", () => {
    for (const { id, goals } of ACADEMY.stages) {
      expect(goals?.length, id).toBeGreaterThan(0);
      for (const goal of goals!) {
        expect(goal.text.trim(), id).not.toBe("");
        expect(goal.times, id).toBeGreaterThan(0);
      }
    }
  });

  it("the player can cast every jutsu a goal shows, as the starter or the character it lends", () => {
    for (const { id, playAs, goals } of ACADEMY.stages) {
      const player = playAs ? CHARACTER_BY_ID.get(playAs) : starter;
      expect(player, id).toBeDefined();
      for (const jutsuId of goals!.flatMap((g) => g.show)) {
        const jutsu = JUTSU_BY_ID.get(jutsuId);
        expect(jutsu?.signs.length, `${id}: ${jutsuId}`).toBeGreaterThan(0);
        expect(canUseJutsu(player!, jutsu!), `${id}: ${jutsuId}`).toBe(true);
      }
    }
  });

  it("the opponent can cast every jutsu in its script", () => {
    for (const { id, opponent, ai } of EVERY_STAGE) {
      if (!ai.script) continue;
      const character = opponent.kind === "character" ? CHARACTER_BY_ID.get(opponent.characterId) : undefined;
      expect(character, id).toBeDefined();
      for (const jutsuId of ai.script) expect(canUseJutsu(character!, JUTSU_BY_ID.get(jutsuId)!), jutsuId).toBe(true);
    }
  });

  it("goals that need an attack have an opponent who attacks", () => {
    for (const { id, goals, ai } of ACADEMY.stages) {
      if (goals!.some((g) => g.on.kind !== "hit")) expect(ai.script?.length, id).toBeGreaterThan(0);
    }
  });
});

describe("character unlocks", () => {
  it("new players have only the starter", () => {
    expect([...unlockedCharacterIds(new Set())]).toEqual(["genin"]);
  });

  it("clearing a stage unlocks the character it rewards", () => {
    const ids = unlockedCharacterIds(new Set(["ch1-1", "ch1-2"]));
    expect(ids.has("sakura")).toBe(true);
    expect(ids.has("naruto")).toBe(false);
    expect(isCharacterUnlocked("sakura", new Set(["ch1-2"]))).toBe(true);
  });

  it("every non-starter character can be unlocked by exactly one stage", () => {
    for (const c of CHARACTERS) {
      if (STARTER_CHARACTER_IDS.includes(c.id)) {
        expect(stageUnlockingCharacter(c.id), c.id).toBeUndefined();
        continue;
      }
      const stages = STAGES.filter((s) => s.rewards?.unlockCharacter === c.id);
      expect(stages.length, `${c.id} unlock stages`).toBe(1);
      expect(stageUnlockingCharacter(c.id)).toBe(stages[0]);
    }
  });

  it("you unlock a character by beating them", () => {
    for (const stage of STAGES) {
      const reward = stage.rewards?.unlockCharacter;
      if (!reward) continue;
      expect(stage.opponent, stage.id).toMatchObject({ kind: "character", characterId: reward });
    }
  });

  it("clearing the whole story unlocks everyone", () => {
    const all = unlockedCharacterIds(new Set(STAGES.map((s) => s.id)));
    expect([...all].sort()).toEqual(CHARACTERS.map((c) => c.id).sort());
  });
});
