import { ACADEMY, CHARACTER_BY_ID, type Character } from "@naruto/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LESSONS } from "../academy/lessons";
import { createGameStore, type GameStoreApi } from "../store/gameStore";
import { canWeaveSigns, isPlayScreen } from "../store/screens";
import { BATTLE_END_DELAY_MS, createStoryCommands, type StoryCommands } from "./storyCommands";
import { afterBattle, afterDialogue, enterStage } from "./storyFlow";

describe("storyFlow", () => {
  it("enterStage opens the before-dialogue", () => {
    expect(enterStage("ch1-1")).toEqual({ name: "dialogue", stageId: "ch1-1", phase: "before" });
    expect(enterStage("nope")).toEqual({ name: "storyMap" });
  });

  it("afterDialogue: before → battle, after → victory", () => {
    expect(afterDialogue("ch1-1", "before")).toEqual({ name: "battle", stageId: "ch1-1" });
    expect(afterDialogue("ch1-1", "after")).toEqual({ name: "result", stageId: "ch1-1", won: true });
  });

  it("afterBattle: a win plays the after-dialogue, a loss goes straight to the result", () => {
    expect(afterBattle("ch1-1", true)).toEqual({ name: "dialogue", stageId: "ch1-1", phase: "after" });
    expect(afterBattle("ch1-1", false)).toEqual({ name: "result", stageId: "ch1-1", won: false });
  });

  it("only the dojo and battle are play screens", () => {
    expect(isPlayScreen({ name: "dojo" })).toBe(true);
    expect(isPlayScreen({ name: "battle", stageId: "ch1-1" })).toBe(true);
    expect(isPlayScreen({ name: "menu" })).toBe(false);
    expect(isPlayScreen({ name: "dialogue", stageId: "ch1-1", phase: "before" })).toBe(false);
  });

  it("the ranked placeholder doesn't start the camera or take signs", () => {
    expect(isPlayScreen({ name: "ranked" })).toBe(false);
    expect(canWeaveSigns({ name: "ranked" }, "fighting")).toBe(false);
  });
});

describe("story commands", () => {
  let store: GameStoreApi;
  let story: StoryCommands;
  const screen = () => store.getState().screen;

  beforeEach(() => {
    store = createGameStore();
    story = createStoryCommands(store);
  });

  it("starts on the menu and navigates between top-level screens", () => {
    expect(screen()).toEqual({ name: "menu" });
    story.openStoryMap();
    expect(screen()).toEqual({ name: "storyMap" });
    story.openDojo();
    expect(screen()).toEqual({ name: "dojo" });
    story.openRanked();
    expect(screen()).toEqual({ name: "ranked" });
    story.openMenu();
    expect(screen()).toEqual({ name: "menu" });
  });

  it("opens the academy, on its first lesson or a chosen one", () => {
    story.openAcademy();
    expect(screen()).toEqual({ name: "academy", lessonId: LESSONS[0]!.id });
    story.openAcademy("elements");
    expect(screen()).toEqual({ name: "academy", lessonId: "elements" });
  });

  it("finishing a lesson marks it as read and opens the next one; after the last one comes the story", () => {
    story.finishLesson("energy");
    expect(store.getState().readLessons).toEqual(["energy"]);
    expect(screen()).toEqual({ name: "academy", lessonId: "guards" });
    story.finishLesson("energy"); // reading it again changes nothing
    expect(store.getState().readLessons).toEqual(["energy"]);
    story.finishLesson(LESSONS.at(-1)!.id);
    expect(store.getState().readLessons).toEqual(["energy", LESSONS.at(-1)!.id]);
    expect(screen()).toEqual({ name: "storyMap" });
  });

  it("leaving a stage goes back to where it was started: its lesson, or the story map", () => {
    const lesson = LESSONS.find((l) => l.practice === ACADEMY.stages.at(-1)!.id)!;
    story.leaveStage(lesson.practice!);
    expect(screen()).toEqual({ name: "academy", lessonId: lesson.id });
    story.leaveStage("ch1-1");
    expect(screen()).toEqual({ name: "storyMap" });
  });

  it("won't start a stage without a character", () => {
    expect(story.startStage("ch1-1")).toBe(false);
    expect(screen()).toEqual({ name: "menu" });
  });

  it("won't start a locked stage", () => {
    store.getState().setCharacter(CHARACTER_BY_ID.get("naruto") as Character);
    expect(story.startStage("ch1-2")).toBe(false);
  });

  it("plays a full stage: dialogue → battle → win → dialogue → result, and saves the clear", () => {
    store.getState().setCharacter(CHARACTER_BY_ID.get("naruto") as Character);
    expect(story.startStage("ch1-1")).toBe(true);
    expect(screen()).toMatchObject({ name: "dialogue", phase: "before" });

    story.finishDialogue();
    expect(screen()).toEqual({ name: "battle", stageId: "ch1-1" });

    story.finishBattle(true);
    expect(store.getState().clearedStages).toEqual(["ch1-1"]);
    expect(screen()).toMatchObject({ name: "dialogue", phase: "after" });

    story.finishDialogue();
    expect(screen()).toEqual({ name: "result", stageId: "ch1-1", won: true });

    expect(story.startStage("ch1-2")).toBe(true); // now unlocked
  });

  it("a loss doesn't clear the stage", () => {
    store.getState().setCharacter(CHARACTER_BY_ID.get("naruto") as Character);
    story.startStage("ch1-1");
    story.finishDialogue();
    story.finishBattle(false);
    expect(store.getState().clearedStages).toEqual([]);
    expect(screen()).toEqual({ name: "result", stageId: "ch1-1", won: false });
  });

  it("finishDialogue / finishBattle do nothing on the wrong screen", () => {
    story.finishDialogue();
    story.finishBattle(true);
    expect(screen()).toEqual({ name: "menu" });
    expect(store.getState().clearedStages).toEqual([]);
  });

  it("clearing a stage twice doesn't duplicate it", () => {
    store.getState().clearStage("ch1-1");
    store.getState().clearStage("ch1-1");
    expect(store.getState().clearedStages).toEqual(["ch1-1"]);
  });
});

describe("battleEnded (from the server)", () => {
  let store: GameStoreApi;
  let story: StoryCommands;
  const screen = () => store.getState().screen;
  const cleared = () => store.getState().clearedStages;
  /** Go straight into a running fight. */
  const fight = (stageId: string) => {
    store.getState().navigate({ name: "battle", stageId });
    store.getState().startFighting();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    store = createGameStore();
    story = createStoryCommands(store);
    fight("ch1-1");
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("saves a win at once, but shows the result only after the final hit has played", () => {
    story.battleEnded("ch1-1", true);
    expect(cleared()).toEqual(["ch1-1"]);
    vi.advanceTimersByTime(BATTLE_END_DELAY_MS - 1);
    expect(screen().name).toBe("battle");
    vi.advanceTimersByTime(1);
    expect(screen()).toEqual({ name: "dialogue", stageId: "ch1-1", phase: "after" });
  });

  it("a loss shows the result without clearing the stage", () => {
    story.battleEnded("ch1-1", false);
    vi.advanceTimersByTime(BATTLE_END_DELAY_MS);
    expect(cleared()).toEqual([]);
    expect(screen()).toEqual({ name: "result", stageId: "ch1-1", won: false });
  });

  it("keeps the win when the player leaves early, and doesn't pull them off the new screen", () => {
    story.battleEnded("ch1-1", true);
    story.openStoryMap();
    vi.advanceTimersByTime(BATTLE_END_DELAY_MS);
    expect(cleared()).toEqual(["ch1-1"]);
    expect(screen()).toEqual({ name: "storyMap" });
  });

  it("doesn't clear or end another stage entered right after a win", () => {
    story.battleEnded("ch1-1", true);
    fight("ch1-2");
    vi.advanceTimersByTime(BATTLE_END_DELAY_MS);
    expect(cleared()).toEqual(["ch1-1"]);
    expect(screen()).toEqual({ name: "battle", stageId: "ch1-2" });
  });

  it("doesn't end a replay of the same stage", () => {
    story.battleEnded("ch1-1", true);
    fight("ch1-1");
    vi.advanceTimersByTime(BATTLE_END_DELAY_MS);
    expect(screen()).toEqual({ name: "battle", stageId: "ch1-1" });
  });

  it("a result that arrives after the player moved on to another battle is saved, but doesn't end that battle", () => {
    fight("ch1-2");
    story.battleEnded("ch1-1", true);
    vi.advanceTimersByTime(BATTLE_END_DELAY_MS);
    expect(cleared()).toEqual(["ch1-1"]);
    expect(screen()).toEqual({ name: "battle", stageId: "ch1-2" });
  });
});
