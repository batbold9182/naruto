import { LABELS, type Hand, type Label, type Sample } from "@naruto/handtracking";
import { describe, expect, it } from "vitest";
import {
  isComplete,
  loadPlayerSigns,
  missingSigns,
  replaceSign,
  savePlayerSigns,
  trainingSamples,
} from "./playerSigns";

const hand: Hand = { side: "left", score: 1, points: [] };
const sample = (label: Label, round = 1): Sample => ({ label, round, hands: [hand] });
const full = LABELS.map((l) => sample(l));

function fakeStorage(fail = false) {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (fail) throw new Error("full");
      data.set(k, v);
    },
  };
}

describe("player signs", () => {
  it("replaceSign swaps one sign's frames and keeps the rest", () => {
    const next = replaceSign([sample("rat"), sample("ox")], "rat", [sample("rat", 2), sample("rat", 2)]);
    expect(next.filter((s) => s.label === "rat").map((s) => s.round)).toEqual([2, 2]);
    expect(next.filter((s) => s.label === "ox")).toHaveLength(1);
  });

  it("missingSigns lists what's left to teach, in order; complete when nothing is", () => {
    expect(missingSigns([])).toEqual(LABELS);
    expect(missingSigns([sample("rat")])).toEqual(LABELS.slice(1));
    expect(isComplete(full.slice(1))).toBe(false);
    expect(isComplete(full)).toBe(true);
  });

  it("the game learns from the player's own signs once all are there, else from the Hand Lab", () => {
    const lab = [sample("tiger", 2)];
    expect(trainingSamples(full, lab)).toBe(full);
    expect(trainingSamples(full.slice(1), lab)).toBe(lab);
  });

  it("saves and loads", () => {
    const storage = fakeStorage();
    expect(loadPlayerSigns(storage)).toEqual([]);
    expect(savePlayerSigns(full, storage)).toBe(true);
    expect(loadPlayerSigns(storage)).toEqual(full);
  });

  it("says so when the browser can't save, and survives broken data", () => {
    expect(savePlayerSigns(full, fakeStorage(true))).toBe(false);
    expect(loadPlayerSigns({ getItem: () => "{oops", setItem: () => {} })).toEqual([]);
    expect(loadPlayerSigns(null)).toEqual([]);
  });
});
