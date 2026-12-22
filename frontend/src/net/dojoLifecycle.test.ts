import { beforeEach, describe, expect, it } from "vitest";
import { createGameStore, type GameStoreApi, type Screen } from "../store/gameStore";
import { bindDojoLifecycle } from "./dojoLifecycle";

let store: GameStoreApi;
let emitted: string[];
let unbind: () => void;
const go = (screen: Screen) => store.getState().navigate(screen);

beforeEach(() => {
  store = createGameStore();
  emitted = [];
  unbind = bindDojoLifecycle(store, {
    emit: ((event: string) => {
      emitted.push(event);
      return true;
    }) as never,
  });
});

describe("dojoLifecycle", () => {
  it("joins the dojo when its screen opens and leaves when it closes", () => {
    go({ name: "dojo" });
    expect(emitted).toEqual(["enterDojo"]);
    go({ name: "menu" });
    expect(emitted).toEqual(["enterDojo", "leaveDojo"]);
  });

  it("sends nothing for other screens, or for store changes while in the dojo", () => {
    go({ name: "storyMap" });
    go({ name: "battle", stageId: "ch1-1" });
    expect(emitted).toEqual([]);
    go({ name: "dojo" });
    store.getState().addLog("hi");
    go({ name: "dojo" });
    expect(emitted).toEqual(["enterDojo"]);
  });

  it("stops after unbinding", () => {
    unbind();
    go({ name: "dojo" });
    expect(emitted).toEqual([]);
  });
});
