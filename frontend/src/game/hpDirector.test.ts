import { beforeEach, describe, expect, it } from "vitest";
import { createGameStore, shownHp, type GameStoreApi } from "../store/gameStore";
import { MAX_HOLD_MS, createHpDirector, type HpDirector, type Schedule } from "./hpDirector";

const snap = (hp: number) => ({
  characterId: "x",
  hp,
  maxHp: 100,
  chakra: 0,
  maxChakra: 0,
  knockedOut: false,
  burning: false,
});

/** Manual clock for failsafe timers. */
function fakeSchedule() {
  let now = 0;
  const timers: { at: number; fn: () => void; cancelled: boolean }[] = [];
  const schedule: Schedule = (fn, ms) => {
    const t = { at: now + ms, fn, cancelled: false };
    timers.push(t);
    return () => (t.cancelled = true);
  };
  const advance = (ms: number) => {
    now += ms;
    for (const t of timers)
      if (!t.cancelled && t.at <= now) {
        t.cancelled = true;
        t.fn();
      }
  };
  return { schedule, advance };
}

let store: GameStoreApi;
let director: HpDirector;
let clock: ReturnType<typeof fakeSchedule>;
const hp = (side: "me" | "opponent") => shownHp(store.getState(), side);

beforeEach(() => {
  store = createGameStore();
  clock = fakeSchedule();
  director = createHpDirector(store, clock.schedule);
  store.getState().navigate({ name: "battle", stageId: "ch1-1" });
  store.getState().setOpponent(snap(60));
  store.getState().setSnapshot(snap(100));
});

describe("hpDirector", () => {
  it("holds the target's HP until the hit lands", () => {
    director.onCast("opponent", 25);
    store.getState().setOpponent(snap(35)); // server already applied it
    expect(hp("opponent")).toBe(60);
    director.onImpact("opponent");
    expect(hp("opponent")).toBe(35);
  });

  it("works the same for hits on the player", () => {
    director.onCast("me", 40);
    store.getState().setSnapshot(snap(60));
    expect(hp("me")).toBe(100);
    director.onImpact("me");
    expect(hp("me")).toBe(60);
  });

  it("two hits in flight drop one at a time", () => {
    director.onCast("opponent", 15);
    director.onCast("opponent", 25);
    store.getState().setOpponent(snap(20)); // 60 − 15 − 25
    expect(hp("opponent")).toBe(60);
    director.onImpact("opponent");
    expect(hp("opponent")).toBe(45);
    director.onImpact("opponent");
    expect(hp("opponent")).toBe(20);
  });

  it("releases a hit after MAX_HOLD_MS if no impact is reported", () => {
    director.onCast("opponent", 25);
    store.getState().setOpponent(snap(35));
    clock.advance(MAX_HOLD_MS - 1);
    expect(hp("opponent")).toBe(60);
    clock.advance(1);
    expect(hp("opponent")).toBe(35);
  });

  it("does nothing outside a story battle (dojo HP is instant)", () => {
    store.getState().navigate({ name: "dojo" });
    director.onCast("me", 40);
    store.getState().setSnapshot(snap(60));
    expect(hp("me")).toBe(60);
  });

  it("ignores zero-damage casts and stray impacts", () => {
    director.onCast("opponent", 0);
    director.onImpact("opponent");
    store.getState().setOpponent(snap(50));
    expect(hp("opponent")).toBe(50);
  });

  it("leaving the battle screen drops anything held", () => {
    director.onCast("opponent", 25);
    store.getState().setOpponent(snap(35));
    store.getState().navigate({ name: "result", stageId: "ch1-1", won: false });
    expect(store.getState().heldHp).toEqual({ me: null, opponent: null });
  });

  it("regen while a hit is flying doesn't show early", () => {
    director.onCast("me", 30);
    store.getState().setSnapshot(snap(70));
    store.getState().setSnapshot(snap(72)); // regen tick before impact
    expect(hp("me")).toBe(100);
    director.onImpact("me");
    expect(hp("me")).toBe(72);
  });
});
