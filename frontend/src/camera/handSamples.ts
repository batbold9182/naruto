// Captured samples: autosaved in localStorage, and saved/loaded as JSON files (landmarks only, never images).
import { LABELS, type Sample } from "@naruto/handtracking";

const KEY = "handlab:samples:v1";

export interface SampleFile {
  version: 1;
  samples: readonly Sample[];
}

export function parseSamples(text: string): Sample[] {
  const data = JSON.parse(text) as Partial<SampleFile>;
  if (data.version !== 1 || !Array.isArray(data.samples)) throw new Error("not a Hand Lab sample file");
  return [...data.samples].filter(
    (s) => LABELS.includes(s.label) && typeof s.round === "number" && Array.isArray(s.hands),
  );
}

export function serializeSamples(samples: readonly Sample[]): string {
  return JSON.stringify({ version: 1, samples } satisfies SampleFile);
}

export function loadSaved(): Sample[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseSamples(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocal(samples: readonly Sample[]): void {
  try {
    localStorage.setItem(KEY, serializeSamples(samples));
  } catch {
    // Too big for localStorage: the JSON download still works.
  }
}

export function download(samples: readonly Sample[]): void {
  const url = URL.createObjectURL(new Blob([serializeSamples(samples)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `handlab-samples-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
