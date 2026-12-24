import { CHARACTER_BY_ID, HIT_DELAY_MS, JUTSU_BY_ID, type Character, type Jutsu } from "@naruto/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { FlyingHits } from "./FlyingHits";
import { Player } from "./Player";

const jutsu = (id: string) => JUTSU_BY_ID.get(id) as Jutsu;

/** `id` as Kakashi without regen, so HP only changes through hits. */
function fighter(id: string): Player {
  const p = new Player(id);
  p.useCharacter({ ...(CHARACTER_BY_ID.get("kakashi") as Character), hpRegenPerSec: 0 }, 0);
  return p;
}

/** Weave and cast so that the cast goes off exactly at `at`. */
function castAt(p: Player, jutsuId: string, at: number): void {
  const { signs } = jutsu(jutsuId);
  signs.forEach((sign, i) => p.addSign(sign, at - (signs.length - 1 - i) * 100));
  expect(p.cast(jutsuId, at).ok).toBe(true);
}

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
    hits.launch(a, b, jutsu("fireball"), 1000);
    expect(hits.land(1000 + HIT_DELAY_MS - 1)).toEqual([]);
    expect(b.snapshot(1000 + HIT_DELAY_MS - 1).hp).toBe(100);

    expect(hits.land(1000 + HIT_DELAY_MS)).toEqual([
      {
        byPlayerId: "a",
        targetId: "b",
        jutsuId: "fireball",
        damage: 40,
        hp: 60,
        knockedOut: false,
        counter: false,
        guarded: false,
      },
    ]);
    expect(hits.land(9999)).toEqual([]);
  });

  it("a guard cast while the attack is in the air works", () => {
    hits.launch(a, b, jutsu("fireball"), 1000);
    castAt(b, "earth_wall", 1700); // −70%
    expect(hits.land(1800)).toMatchObject([{ damage: 12, guarded: true }]);
  });

  it("a guard that runs out before the attack lands doesn't help", () => {
    castAt(b, "clone", 500); // lasts 1.5 s
    hits.launch(a, b, jutsu("fireball"), 1300); // cast while the guard is up, lands at 2100
    expect(hits.land(2100)).toMatchObject([{ damage: 40, guarded: false }]);
  });

  it("counters use what the target cast last when it lands", () => {
    hits.launch(a, b, jutsu("fireball"), 1000);
    castAt(b, "wind_blade", 1700); // fire beats wind
    expect(hits.land(1800)).toMatchObject([{ damage: 60, counter: true }]);
  });

  it("the first hit to land wins: a knocked-out fighter's attacks are lost", () => {
    a.takeDamage(90, 0); // both on 10 HP
    b.takeDamage(90, 0);
    hits.launch(a, b, jutsu("fireball"), 1000);
    hits.launch(b, a, jutsu("fireball"), 1010);
    // Both are due in the same check.
    expect(hits.land(2000)).toMatchObject([{ byPlayerId: "a", targetId: "b", knockedOut: true }]);
    expect(a.snapshot(2000).hp).toBe(10);
  });

  it("jutsus that do no damage launch nothing; a burn counts as damage", () => {
    hits.launch(a, b, jutsu("earth_wall"), 0);
    hits.launch(a, b, jutsu("fizzle"), 0);
    expect(hits.land(HIT_DELAY_MS)).toEqual([]);
    hits.launch(a, b, jutsu("amaterasu"), 0);
    expect(hits.land(HIT_DELAY_MS)).toMatchObject([{ jutsuId: "amaterasu", damage: 20 }]);
  });

  it("cancelFor drops hits from and at a player, and keeps the others", () => {
    const c = fighter("c");
    hits.launch(a, b, jutsu("fireball"), 0);
    hits.launch(b, c, jutsu("fireball"), 0);
    hits.launch(c, a, jutsu("fireball"), 0);
    hits.cancelFor(a);
    expect(hits.land(HIT_DELAY_MS)).toMatchObject([{ byPlayerId: "b", targetId: "c" }]);
  });
});
