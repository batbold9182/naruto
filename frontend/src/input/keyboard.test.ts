import type { Sign } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { createKeyboardSignSource } from "./keyboard";
import { bindShortcuts } from "./shortcuts";

/** Tiny stand-in for window's keydown listeners. */
function fakeWindow() {
  const listeners = new Set<(e: KeyboardEvent) => void>();
  return {
    addEventListener: (_: string, fn: (e: KeyboardEvent) => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: (e: KeyboardEvent) => void) => listeners.delete(fn),
    press: (key: string, repeat = false) => {
      for (const fn of listeners) fn({ key, repeat } as KeyboardEvent);
    },
    get count() {
      return listeners.size;
    },
  };
}

describe("keyboard sign source", () => {
  it("maps keys to signs, ignores other keys and key repeat", () => {
    const win = fakeWindow();
    const signs: Sign[] = [];
    createKeyboardSignSource(win as unknown as Window).start((s) => signs.push(s));
    win.press("1");
    win.press("=");
    win.press("a");
    win.press("3", true);
    expect(signs).toEqual(["rat", "boar"]);
  });

  it("stop() removes the listener", () => {
    const win = fakeWindow();
    const stop = createKeyboardSignSource(win as unknown as Window).start(() => {});
    expect(win.count).toBe(1);
    stop();
    expect(win.count).toBe(0);
  });
});

describe("shortcuts", () => {
  it("Escape toggles the camera", () => {
    const win = fakeWindow();
    let toggles = 0;
    bindShortcuts({ toggleCamera: () => toggles++ }, win as unknown as Window);
    win.press("Escape");
    win.press("1");
    expect(toggles).toBe(1);
  });
});
