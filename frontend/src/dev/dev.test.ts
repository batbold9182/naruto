import {
  CHARACTER_BY_ID,
  JUTSU_BY_ID,
  MIN_SIGN_INTERVAL_MS,
  STAGES,
  jutsusFor,
  type Character,
  type Sign,
} from "@naruto/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCommands } from "../game/commands";
import { createGameStore, type GameStoreApi } from "../store/gameStore";
import { createDevCaster } from "./devCast";
import { bindDevHotkeys } from "./hotkeys";
import { resetProgress, unlockAll } from "./progress";
import { WEAVE_GAP_MS, jutsuAt, weave } from "./weave";

const itachi = CHARACTER_BY_ID.get("itachi") as Character;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("weave", () => {
  it("sends the first sign now and the rest WEAVE_GAP_MS apart", () => {
    const sent: Sign[] = [];
    weave(["bird", "dragon", "ox"], (s) => sent.push(s));
    expect(sent).toEqual(["bird"]);
    vi.advanceTimersByTime(WEAVE_GAP_MS);
    expect(sent).toEqual(["bird", "dragon"]);
    vi.advanceTimersByTime(WEAVE_GAP_MS);
    expect(sent).toEqual(["bird", "dragon", "ox"]);
  });

  it("is slower than the server's minimum sign interval", () => {
    expect(WEAVE_GAP_MS).toBeGreaterThan(MIN_SIGN_INTERVAL_MS);
  });

  it("cancel stops the signs not sent yet", () => {
    const sent: Sign[] = [];
    const cancel = weave(["bird", "dragon", "ox"], (s) => sent.push(s));
    cancel();
    vi.advanceTimersByTime(1000);
    expect(sent).toEqual(["bird"]);
  });

  it("jutsuAt follows the jutsu list order", () => {
    expect(jutsuAt(itachi, 0)).toBe(jutsusFor(itachi)[0]);
    expect(jutsuAt(itachi, 99)).toBeUndefined();
    expect(jutsuAt(null, 0)).toBeUndefined();
  });
});

describe("createDevCaster", () => {
  let store: GameStoreApi;
  let made: Sign[];
  const caster = () => createDevCaster(store, { makeSign: (s) => made.push(s) });

  beforeEach(() => {
    store = createGameStore();
    made = [];
    store.getState().setCharacter(itachi);
    store.getState().navigate({ name: "battle", stageId: "ch1-1" });
    store.getState().startFighting();
  });

  it("casts by id with the jutsu's real signs", () => {
    expect(caster().cast("amaterasu")?.id).toBe("amaterasu");
    vi.advanceTimersByTime(1000);
    expect(made).toEqual(JUTSU_BY_ID.get("amaterasu")!.signs);
  });

  it("casts by list position", () => {
    const first = jutsusFor(itachi)[0]!;
    expect(caster().cast(0)).toBe(first);
    vi.advanceTimersByTime(1000);
    expect(made).toEqual(first.signs);
  });

  it("a new cast replaces one still being woven", () => {
    const c = caster();
    c.cast("amaterasu"); // bird now, then dragon, ox, snake
    c.cast("tsukuyomi");
    vi.advanceTimersByTime(1000);
    expect(made).toEqual(["bird", ...JUTSU_BY_ID.get("tsukuyomi")!.signs]);
  });

  it("interrupting a cast casts the new jutsu, not a mix of both, and never too fast", () => {
    vi.advanceTimersByTime(1000);
    store.getState().setCharacter(CHARACTER_BY_ID.get("kakashi") as Character);
    const casts: string[] = [];
    const signTimes: number[] = [];
    const commands = createCommands(store, {
      emit: ((event: string, payload: { jutsuId: string }) => {
        if (event === "signLocked") signTimes.push(performance.now());
        if (event === "castRequest") casts.push(payload.jutsuId);
      }) as never,
    });
    const c = createDevCaster(store, commands);
    c.cast("lightning_spear"); // bird, then interrupted
    vi.advanceTimersByTime(30);
    c.cast("raikiri"); // bird + ox hare monkey would be Lightning Spear
    vi.advanceTimersByTime(2000);
    expect(casts).toEqual(["raikiri"]);
    expect(signTimes).toHaveLength(5);
    for (let i = 1; i < signTimes.length; i++) {
      expect(signTimes[i]! - signTimes[i - 1]!).toBeGreaterThan(MIN_SIGN_INTERVAL_MS);
    }
  });

  it("sends nothing during the countdown, like the keyboard", () => {
    store.getState().navigate({ name: "battle", stageId: "ch1-1" }); // back to the 3-2-1
    caster().cast("amaterasu");
    vi.advanceTimersByTime(1000);
    expect(made).toEqual([]);
  });

  it("logs unknown jutsus", () => {
    expect(caster().cast("nope")).toBeUndefined();
    expect(store.getState().log[0]?.text).toContain("nope");
  });
});

describe("bindDevHotkeys", () => {
  const press = (target: EventTarget, init: KeyboardEventInit) =>
    target.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { repeat: false, ...init }));

  it("Shift + sign key gives the list position; plain keys and repeats are ignored", () => {
    const target = new EventTarget();
    const got: number[] = [];
    const unbind = bindDevHotkeys((i) => got.push(i), target as unknown as Window);
    press(target, { code: "Digit1", shiftKey: true });
    press(target, { code: "Digit0", shiftKey: true });
    press(target, { code: "Equal", shiftKey: true });
    press(target, { code: "Digit2", shiftKey: false }); // a sign, not a cast
    press(target, { code: "Digit3", shiftKey: true, repeat: true });
    press(target, { code: "KeyA", shiftKey: true });
    expect(got).toEqual([0, 9, 11]);
    unbind();
    press(target, { code: "Digit1", shiftKey: true });
    expect(got).toEqual([0, 9, 11]);
  });
});

describe("progress", () => {
  it("unlocks every stage, and resets", () => {
    const store = createGameStore();
    unlockAll(store);
    expect(store.getState().clearedStages).toEqual(STAGES.map((s) => s.id));
    store.getState().readLesson("energy");
    resetProgress(store);
    expect(store.getState().readLessons).toEqual([]);
    expect(store.getState().clearedStages).toEqual([]);
  });
});
