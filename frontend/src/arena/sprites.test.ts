import { describe, expect, it } from "vitest";
import { BACKGROUNDS, backgroundCandidates, randomBackground, signCandidates, spriteCandidates } from "./sprites";
import { Tweens, easeOutCubic, linear, pingPong } from "./tween";

describe("spriteCandidates", () => {
  it("idle: private then public", () => {
    expect(spriteCandidates("genin", "idle")).toEqual(["/art-private/genin/idle.png", "/art/genin/idle.png"]);
  });

  it("other states fall back to idle", () => {
    expect(spriteCandidates("genin", "hurt")).toEqual([
      "/art-private/genin/hurt.png",
      "/art/genin/hurt.png",
      "/art-private/genin/idle.png",
      "/art/genin/idle.png",
    ]);
  });

  it("backgrounds: private then public", () => {
    expect(backgroundCandidates()).toEqual(["/art-private/backgrounds/dojo.png", "/art/backgrounds/dojo.png"]);
    expect(backgroundCandidates("ruins")).toEqual(["/art-private/backgrounds/ruins.png", "/art/backgrounds/ruins.png"]);
  });

  it("hand signs: private then public", () => {
    expect(signCandidates("tiger")).toEqual(["/art-private/signs/tiger.png", "/art/signs/tiger.png"]);
  });

  it("randomBackground: covers the whole list and never runs past its end", () => {
    expect(randomBackground(() => 0)).toBe(BACKGROUNDS[0]);
    expect(randomBackground(() => 0.99)).toBe(BACKGROUNDS.at(-1));
    expect(randomBackground(() => 1)).toBe("dojo");
  });

  it("the academy's background is only for the academy", () => {
    expect(BACKGROUNDS).not.toContain("academy");
  });
});

describe("Tweens", () => {
  it("interpolates over time and resolves at the end", async () => {
    const tweens = new Tweens();
    const values: number[] = [];
    let done = false;
    const p = tweens.add(100, (v) => values.push(v), linear).then(() => (done = true));
    tweens.update(25);
    tweens.update(25);
    expect(values).toEqual([0.25, 0.5]);
    tweens.update(100); // overshoot clamps to 1
    await p;
    expect(values.at(-1)).toBe(1);
    expect(done).toBe(true);
    expect(tweens.size).toBe(0);
  });

  it("zero duration completes immediately", async () => {
    const tweens = new Tweens();
    let last = -1;
    await tweens.add(0, (v) => (last = v));
    expect(last).toBe(1);
  });

  it("clear drops running tweens", () => {
    const tweens = new Tweens();
    void tweens.add(100, () => {});
    tweens.clear();
    expect(tweens.size).toBe(0);
  });

  it("eases: cubic out ends at 1, pingPong returns to 0", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(pingPong(0)).toBe(0);
    expect(pingPong(0.5)).toBe(1);
    expect(pingPong(1)).toBe(0);
  });
});
