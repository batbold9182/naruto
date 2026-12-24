import { describe, expect, it } from "vitest";
import { COUNTER_MULTIPLIER } from "../config";
import { computeDamage } from "./damage";

const fire = { power: 40, element: "fire" as const };

describe("computeDamage", () => {
  it("deals base power with no counter", () => {
    expect(computeDamage(fire, null)).toEqual({ damage: 40, counter: false });
  });

  it("applies the counter bonus when the attack beats the target's last element", () => {
    expect(computeDamage(fire, "wind")).toEqual({ damage: 40 * COUNTER_MULTIPLIER, counter: true });
    expect(computeDamage(fire, "water").counter).toBe(false); // water is not beaten by fire
  });

  it("zero-power jutsus deal nothing and report nothing", () => {
    expect(computeDamage({ power: 0, element: "water" }, "fire")).toEqual({ damage: 0, counter: false });
  });
});
