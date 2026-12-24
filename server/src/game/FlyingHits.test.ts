import {
  CHARACTER_BY_ID,
  COUNTER_MULTIPLIER,
  DODGE_BOOST,
  HIT_DELAY_MS,
  JUTSU_BY_ID,
  type Character,
  type Jutsu,
} from "@naruto/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { FlyingHits } from "./FlyingHits";
import { Player } from "./Player";
import type { CastSuccess } from "./types";

const jutsu = (id: string) => JUTSU_BY_ID.get(id) as Jutsu;

const FIREBALL = jutsu("fireball").power;
const FULL_HP = (CHARACTER_BY_ID.get("kakashi") as Character).maxHp;

/** `id` as Kakashi without regen, so HP only changes through hits. */
function fighter(id: string): Player {
  const p = new Player(id);
  p.useCharacter({ ...(CHARACTER_BY_ID.get("kakashi") as Character), hpRegenPerSec: 0 }, 0);
  return p;
}

const launch = (caster: Player, target: Player, jutsuId: string, now: number) =>
  hits.launch(caster, target, { ok: true, jutsu: jutsu(jutsuId) }, now);

/** Weave and cast so that the cast goes off exactly at `at`. */
function weaveAndCast(p: Player, jutsuId: string, at: number): CastSuccess {
  const { signs } = jutsu(jutsuId);
  signs.forEach((sign, i) => p.addSign(sign, at - (signs.length - 1 - i) * 100));
  const result = p.cast(jutsuId, at);
  if (!result.ok) throw new Error(result.reason);
  return result;
}
const castAt = (p: Player, jutsuId: string, at: number) => void weaveAndCast(p, jutsuId, at);

let hits: FlyingHits;
let a: Player;
let b: Player;
beforeEach(() => {
  hits = new FlyingHits();
  a = fighter("a");
  b = fighter("b");
});

describe("FlyingHits", () => {
  it("a hit lands HIT_DELAY_MS after the launch, once", () => {
    launch(a, b, "fireball", 1000);
    expect(hits.land(1000 + HIT_DELAY_MS - 1)).toEqual([]);
    expect(b.snapshot(1000 + HIT_DELAY_MS - 1).hp).toBe(FULL_HP);

    expect(hits.land(1000 + HIT_DELAY_MS)).toEqual([
      {
        byPlayerId: "a",
        targetId: "b",
        jutsuId: "fireball",
        damage: FIREBALL,
        hp: FULL_HP - FIREBALL,
        knockedOut: false,
        counter: false,
        absorbed: 0,
        dodged: false,
        shieldBroken: false,
      },
    ]);
    expect(hits.land(9999)).toEqual([]);
  });

  it("a guard cast while the attack is in the air works", () => {
    launch(a, b, "fireball", 1000);
    castAt(b, "earth_wall", 1700);
    expect(hits.land(1800)).toMatchObject([{ absorbed: 70, damage: FIREBALL - 70 }]);
  });

  it("a guard that runs out before the attack lands doesn't help", () => {
    castAt(b, "substitution", 500); // lasts 1.5 s
    launch(a, b, "fireball", 1300); // cast while the guard is up, lands at 2100
    expect(hits.land(2100)).toMatchObject([{ damage: FIREBALL, dodged: false }]);
  });

  it("dodging an attack makes your next one 25% stronger, once", () => {
    launch(a, b, "fireball", 1000);
    castAt(b, "substitution", 1700);
    expect(hits.land(1800)).toMatchObject([{ targetId: "b", damage: 0, dodged: true, hp: FULL_HP }]);

    const first = weaveAndCast(b, "fireball", 3000);
    expect(first.boosted).toBe(true);
    hits.launch(b, a, first, 3000);
    expect(hits.land(3800)).toMatchObject([{ targetId: "a", damage: Math.round(FIREBALL * DODGE_BOOST) }]);
    expect(weaveAndCast(b, "wind_blade", 6000).boosted).toBeUndefined();
  });

  it("counters use what the target cast last when it lands", () => {
    launch(a, b, "fireball", 1000);
    castAt(b, "wind_blade", 1700); // fire beats wind
    expect(hits.land(1800)).toMatchObject([{ damage: Math.round(FIREBALL * COUNTER_MULTIPLIER), counter: true }]);
  });

  it("the first hit to land wins: a knocked-out fighter's attacks are lost", () => {
    a.takeDamage(FULL_HP - 10, 0); // both on 10 HP
    b.takeDamage(FULL_HP - 10, 0);
    launch(a, b, "fireball", 1000);
    launch(b, a, "fireball", 1010);
    // Both are due in the same check.
    expect(hits.land(2000)).toMatchObject([{ byPlayerId: "a", targetId: "b", knockedOut: true }]);
    expect(a.snapshot(2000).hp).toBe(10);
  });

  it("jutsus that do no damage launch nothing; a burn counts as damage", () => {
    launch(a, b, "earth_wall", 0);
    launch(a, b, "fizzle", 0);
    expect(hits.land(HIT_DELAY_MS)).toEqual([]);
    launch(a, b, "amaterasu", 0);
    expect(hits.land(HIT_DELAY_MS)).toMatchObject([{ jutsuId: "amaterasu", damage: 20 }]);
  });

  it("cancelFor drops hits from and at a player, and keeps the others", () => {
    const c = fighter("c");
    launch(a, b, "fireball", 0);
    launch(b, c, "fireball", 0);
    launch(c, a, "fireball", 0);
    hits.cancelFor(a);
    expect(hits.land(HIT_DELAY_MS)).toMatchObject([{ byPlayerId: "b", targetId: "c" }]);
  });
});
