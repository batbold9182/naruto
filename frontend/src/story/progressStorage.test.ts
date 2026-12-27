import { describe, expect, it } from "vitest";
import { loadProgress, loadReadLessons, saveProgress, saveReadLessons } from "./progressStorage";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

describe("progressStorage", () => {
  it("round-trips cleared stages", () => {
    const storage = memoryStorage();
    saveProgress(["ch1-1", "ch1-2"], storage);
    expect(loadProgress(storage)).toEqual(["ch1-1", "ch1-2"]);
  });

  it("starts empty when nothing is saved or storage is unavailable", () => {
    expect(loadProgress(memoryStorage())).toEqual([]);
    expect(loadProgress(null)).toEqual([]);
  });

  it("ignores corrupt data and unknown stage ids", () => {
    const storage = memoryStorage();
    saveProgress(["ch1-1"], storage);
    const key = [...storage.data.keys()][0]!;

    storage.data.set(key, "{not json");
    expect(loadProgress(storage)).toEqual([]);

    storage.data.set(key, JSON.stringify(["ch1-1", "deleted-stage", 42]));
    expect(loadProgress(storage)).toEqual(["ch1-1"]);
  });

  it("keeps the lessons you've read apart from the cleared stages, and drops unknown ones", () => {
    const storage = memoryStorage();
    saveProgress(["ch1-1"], storage);
    saveReadLessons(["energy"], storage);
    expect(loadReadLessons(storage)).toEqual(["energy"]);
    expect(loadProgress(storage)).toEqual(["ch1-1"]);
    storage.data.set([...storage.data.keys()][1]!, JSON.stringify(["energy", "old-lesson", 42]));
    expect(loadReadLessons(storage)).toEqual(["energy"]);
    expect(loadReadLessons(null)).toEqual([]);
  });

  it("never throws if storage throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadProgress(broken)).toEqual([]);
    expect(() => saveProgress(["ch1-1"], broken)).not.toThrow();
  });
});
