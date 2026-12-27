import { HIT_DELAY_MS, SEQUENCE_TIMEOUT_MS } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { chooseGuard, predictAttack } from "./read";
import { botPlayer, character, jutsu, signsAt, viewOf } from "../test/botView";

describe("predictAttack", () => {
  const chidori = jutsu("chidori"); // 3 signs
  const weaving = (count: number) => viewOf({ signs: signsAt(chidori.signs.slice(0, count), 1000, 400) });

  it("guesses the jutsu from its first two signs, and when it will land", () => {
    expect(predictAttack(weaving(2), 1100)).toMatchObject({
      damage: chidori.power,
      element: "lightning",
      landsAt: 1000 + 400 + HIT_DELAY_MS, // one more sign at the same speed, then the flight
    });
  });

  it("one sign isn't enough, and signs that stopped don't count", () => {
    expect(predictAttack(weaving(1), 1100)).toBeNull();
    expect(predictAttack(weaving(2), 1001 + SEQUENCE_TIMEOUT_MS)).toBeNull();
  });

  it("follows the player when they change jutsu halfway", () => {
    const signs = signsAt([...chidori.signs.slice(0, 2), ...jutsu("fireball").signs.slice(0, 3)], 3000, 400);
    expect(predictAttack(viewOf({ signs }), 3100)).toMatchObject({ element: "fire" });
  });

  it("ignores guards", () => {
    const signs = signsAt(jutsu("clone").signs.slice(0, 2), 1000, 400);
    expect(predictAttack(viewOf({ character: character("genin"), signs }), 1100)).toBeNull();
  });

  it("sees a fusion coming", () => {
    const signs = signsAt(jutsu("wind_blade").signs.slice(0, 2), 1000, 400);
    const kakashi = { character: character("kakashi"), signs, chakra: 80 };
    const fused = viewOf({ ...kakashi, lastCast: { jutsu: jutsu("fireball"), ts: 0 } });
    expect(predictAttack(fused, 1100)?.damage).toBe(jutsu("firestorm").power);
    expect(predictAttack(viewOf(kakashi), 1100)?.damage).toBe(jutsu("wind_blade").power);
  });

  it("an attack already in the air comes first", () => {
    const view = viewOf(weaving(2).foe, [{ jutsu: jutsu("hosenka"), landsAt: 1500 }]);
    expect(predictAttack(view, 1100)).toMatchObject({ damage: jutsu("hosenka").power, landsAt: 1500 });
  });
});

describe("chooseGuard", () => {
  const attack = (damage: number, landsAt: number, over = {}) => ({
    key: "x",
    damage,
    blockable: damage,
    element: "fire" as const,
    landsAt,
    ...over,
  });
  const options = { now: 0, signMs: 400, nextSignAt: 0, signsLost: 0 };

  it("dodges a big hit", () => {
    expect(chooseGuard(botPlayer("gaara"), attack(90, 1000), options)?.id).toBe("substitution");
  });

  it("doesn't start what can't be ready in time", () => {
    expect(chooseGuard(botPlayer("gaara"), attack(90, 400), options)).toBeNull(); // 2 signs take 400 ms
    expect(chooseGuard(botPlayer("gaara"), attack(90, 1000), { ...options, nextSignAt: 700 })).toBeNull();
  });

  it("puts a wall up when a dodge would run out before the hit", () => {
    expect(chooseGuard(botPlayer("gaara"), attack(90, 3500), options)?.id).toBe("earth_wall");
  });

  it("doesn't stop for a small hit, or if it would throw too many signs away", () => {
    expect(chooseGuard(botPlayer("gaara"), attack(25, 1000), options)).toBeNull();
    expect(chooseGuard(botPlayer("gaara"), attack(45, 1000), { ...options, signsLost: 4 })).toBeNull();
  });

  it("knows a wall doesn't stop Amaterasu's fire", () => {
    const amaterasu = { blockable: 20 };
    expect(chooseGuard(botPlayer("gaara"), attack(100, 3500, amaterasu), options)).toBeNull();
    expect(chooseGuard(botPlayer("gaara"), attack(100, 1000, amaterasu), options)?.id).toBe("substitution");
  });

  it("doesn't count on a wall that would fuse with its last jutsu instead of going up", () => {
    const itachi = botPlayer("itachi");
    const later = attack(90, 5000);
    expect(chooseGuard(itachi, later, { ...options, now: 1000, nextSignAt: 1000 })?.id).toBe("water_wall");
    jutsu("fireball").signs.forEach((sign, i) => itachi.addSign(sign, 100 * (i + 1)));
    expect(itachi.cast("fireball", 1000).ok).toBe(true);
    expect(chooseGuard(itachi, later, { ...options, now: 1000, nextSignAt: 1000 })).toBeNull(); // a fizzle
    expect(chooseGuard(itachi, later, { ...options, now: 2600, nextSignAt: 2600 })?.id).toBe("water_wall");
  });

  it("is happy with a guard that's already up", () => {
    const p = botPlayer("gaara");
    p.guards.raise(jutsu("earth_wall"), 0);
    expect(chooseGuard(p, attack(90, 1000), options)).toBeNull();
    expect(chooseGuard(p, attack(90, 6000), { ...options, now: 5000, nextSignAt: 5000 })?.id).toBe("substitution");
  });
});
