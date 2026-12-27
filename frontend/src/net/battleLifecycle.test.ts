import { beforeEach, describe, expect, it } from "vitest";
import { createGameStore, type GameStoreApi, type Screen } from "../store/gameStore";
import { canWeaveSigns } from "../store/screens";
import { bindBattleLifecycle } from "./battleLifecycle";

let store: GameStoreApi;
let emitted: { event: string; payload: unknown }[];

beforeEach(() => {
  store = createGameStore();
  emitted = [];
  bindBattleLifecycle(store, {
    emit: ((event: string, payload?: unknown) => {
      emitted.push({ event, payload });
      return true;
    }) as never,
  });
});

const go = (screen: Screen) => store.getState().navigate(screen);

describe("battle phase", () => {
  it("entering a battle starts the countdown; startFighting switches to fighting", () => {
    go({ name: "battle", stageId: "ch1-2" });
    expect(store.getState().battlePhase).toBe("countdown");
    store.getState().startFighting();
    expect(store.getState().battlePhase).toBe("fighting");
  });

  it("re-entering a battle resets to the countdown", () => {
    go({ name: "battle", stageId: "ch1-2" });
    store.getState().startFighting();
    go({ name: "result", stageId: "ch1-2", won: true });
    go({ name: "battle", stageId: "ch1-2" });
    expect(store.getState().battlePhase).toBe("countdown");
  });

  it("startFighting does nothing outside a battle", () => {
    go({ name: "dojo" });
    store.getState().startFighting();
    expect(store.getState().battlePhase).toBe("countdown");
  });

  it("signs count in the dojo and after the countdown only", () => {
    expect(canWeaveSigns({ name: "dojo" }, "countdown")).toBe(true);
    expect(canWeaveSigns({ name: "battle", stageId: "ch1-2" }, "countdown")).toBe(false);
    expect(canWeaveSigns({ name: "battle", stageId: "ch1-2" }, "fighting")).toBe(true);
    expect(canWeaveSigns({ name: "menu" }, "fighting")).toBe(false);
  });
});

describe("battleLifecycle", () => {
  it("does not start the server battle during the countdown", () => {
    go({ name: "battle", stageId: "ch1-2" });
    expect(emitted).toEqual([]);
  });

  it("starts the server battle when the countdown ends", () => {
    go({ name: "battle", stageId: "ch1-2" });
    store.getState().startFighting();
    expect(emitted).toEqual([{ event: "startBattle", payload: { stageId: "ch1-2" } }]);
  });

  it("leaving the battle screen leaves the battle and clears the opponent", () => {
    go({ name: "battle", stageId: "ch1-2" });
    store.getState().startFighting();
    store.getState().setOpponent({
      characterId: "sakura",
      hp: 1,
      maxHp: 90,
      chakra: 0,
      maxChakra: 90,
      knockedOut: false,
      burning: false,
      guards: [],
      lastElement: null,
    });
    go({ name: "storyMap" });
    expect(emitted.map((e) => e.event)).toEqual(["startBattle", "leaveBattle"]);
    expect(store.getState().opponent).toBeNull();
  });

  it("retreating during the countdown only sends leaveBattle (a no-op on the server)", () => {
    go({ name: "battle", stageId: "ch1-2" });
    go({ name: "storyMap" });
    expect(emitted.map((e) => e.event)).toEqual(["leaveBattle"]);
  });

  it("other store changes and non-battle screens send nothing", () => {
    go({ name: "storyMap" });
    store.getState().addLog("hi");
    go({ name: "dialogue", stageId: "ch1-1", phase: "before" });
    expect(emitted).toEqual([]);
  });
});
