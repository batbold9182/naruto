// The player's own hand signs, taught in the Academy (webcam) and saved in this browser: landmarks only, never images.
import { LABELS, type Label, type Sample } from "@naruto/handtracking";
import { parseSamples, serializeSamples } from "./handSamples";

const KEY = "jutsu-dojo:hand-signs:v1";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): StorageLike | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadPlayerSigns(storage: StorageLike | null = defaultStorage()): Sample[] {
  try {
    const raw = storage?.getItem(KEY);
    return raw ? parseSamples(raw) : [];
  } catch {
    return [];
  }
}

/** False if the browser couldn't save them (storage full or blocked): they then last until the page closes. */
export function savePlayerSigns(samples: readonly Sample[], storage: StorageLike | null = defaultStorage()): boolean {
  try {
    storage?.setItem(KEY, serializeSamples(samples));
    return storage !== null;
  } catch {
    return false;
  }
}

/** `samples` with every frame of `label` swapped for `frames`. */
export function replaceSign(samples: readonly Sample[], label: Label, frames: readonly Sample[]): Sample[] {
  return [...samples.filter((s) => s.label !== label), ...frames];
}

/** What still has to be taught, in order: the 12 signs, then resting hands ("none"). */
export function missingSigns(samples: readonly Sample[]): Label[] {
  const taught = new Set(samples.map((s) => s.label));
  return LABELS.filter((l) => !taught.has(l));
}

export function isComplete(samples: readonly Sample[]): boolean {
  return missingSigns(samples).length === 0;
}

/**
 * What the recognizer learns from: the player's own signs once every one is there (with some missing, their
 * shapes would be taken for the ones it knows), else the Hand Lab's samples (dev).
 */
export function trainingSamples(player: readonly Sample[], handLab: readonly Sample[]): readonly Sample[] {
  return isComplete(player) ? player : handLab;
}
