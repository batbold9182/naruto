import { describe, expect, it } from "vitest";
import { SignLockIn } from "./lockIn";

describe("SignLockIn", () => {
  it("locks after the fast hold when both models agree", () => {
    const l = new SignLockIn();
    expect(l.update("tiger", "both", 0)).toBeNull();
    expect(l.update("tiger", "both", 149)).toBeNull();
    expect(l.update("tiger", "both", 150)).toBe("tiger");
  });

  it("needs the slow hold when only one model is confident", () => {
    const l = new SignLockIn();
    l.update("tiger", "single", 0);
    expect(l.update("tiger", "single", 399)).toBeNull();
    expect(l.update("tiger", "single", 400)).toBe("tiger");
  });

  it("fires only once while the same sign is held", () => {
    const l = new SignLockIn();
    l.update("tiger", "both", 0);
    expect(l.update("tiger", "both", 200)).toBe("tiger");
    expect(l.update("tiger", "both", 1000)).toBeNull();
  });

  it("can lock the same sign again after passing through no sign", () => {
    const l = new SignLockIn();
    l.update("tiger", "both", 0);
    l.update("tiger", "both", 200);
    l.update(null, "both", 300);
    l.update("tiger", "both", 310);
    expect(l.update("tiger", "both", 460)).toBe("tiger");
  });

  it("restarts the hold timer when the sign changes", () => {
    const l = new SignLockIn();
    l.update("tiger", "both", 0);
    l.update("ox", "both", 100);
    expect(l.update("ox", "both", 200)).toBeNull();
    expect(l.update("ox", "both", 250)).toBe("ox");
  });

  it("accepts custom hold times", () => {
    const l = new SignLockIn({ fastHoldMs: 50 });
    l.update("rat", "both", 0);
    expect(l.update("rat", "both", 50)).toBe("rat");
  });

  it("reset clears state", () => {
    const l = new SignLockIn();
    l.update("tiger", "both", 0);
    l.update("tiger", "both", 200);
    l.reset();
    l.update("tiger", "both", 300);
    expect(l.update("tiger", "both", 450)).toBe("tiger");
  });
});
