import { SEQUENCE_TIMEOUT_MS } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { MAX_LOG_ENTRIES, createGameStore } from "./gameStore";

describe("gameStore", () => {
  it("keeps the log newest-first and capped", () => {
    const store = createGameStore();
    for (let i = 0; i < MAX_LOG_ENTRIES + 5; i++) store.getState().addLog(`line ${i}`);
    const log = store.getState().log;
    expect(log).toHaveLength(MAX_LOG_ENTRIES);
    expect(log[0]?.text).toBe(`line ${MAX_LOG_ENTRIES + 4}`);
    expect(new Set(log.map((e) => e.id)).size).toBe(MAX_LOG_ENTRIES); // unique React keys
  });

  it("defaults log entries to info", () => {
    const store = createGameStore();
    store.getState().addLog("hi");
    expect(store.getState().log[0]?.kind).toBe("info");
  });

  it("expireSequence clears only timed-out sequences", () => {
    const store = createGameStore();
    store.getState().setSequence(["rat"], 1000);
    store.getState().expireSequence(1000 + SEQUENCE_TIMEOUT_MS);
    expect(store.getState().sequence).toEqual(["rat"]);
    store.getState().expireSequence(1000 + SEQUENCE_TIMEOUT_MS + 1);
    expect(store.getState().sequence).toEqual([]);
  });

  it("tracks camera status and error", () => {
    const store = createGameStore();
    expect(store.getState().camera).toBe("starting");
    store.getState().setCamera("error", "denied");
    expect(store.getState()).toMatchObject({ camera: "error", cameraError: "denied" });
    store.getState().setCamera("on");
    expect(store.getState().cameraError).toBeNull();
  });
});

describe("gameStore: opponent", () => {
  const snap = {
    characterId: "sasuke",
    hp: 100,
    maxHp: 100,
    chakra: 100,
    maxChakra: 100,
    knockedOut: false,
    burning: false,
    guards: [],
    lastElement: null,
  };

  it("tracks the opponent's sign trail and expires it", () => {
    const store = createGameStore();
    store.getState().setOpponent(snap);
    store.getState().addOpponentSign("ox", 1000);
    store.getState().addOpponentSign("hare", 1200);
    expect(store.getState().opponentSequence).toEqual(["ox", "hare"]);
    store.getState().expireSequence(1200 + SEQUENCE_TIMEOUT_MS + 1);
    expect(store.getState().opponentSequence).toEqual([]);
  });

  it("starting or ending a battle clears the trail; HP updates keep it", () => {
    const store = createGameStore();
    store.getState().setOpponent(snap);
    store.getState().addOpponentSign("ox", 1000);
    store.getState().setOpponent({ ...snap, hp: 50 });
    expect(store.getState().opponentSequence).toEqual(["ox"]);
    store.getState().setOpponent(null);
    expect(store.getState().opponentSequence).toEqual([]);
  });
});
