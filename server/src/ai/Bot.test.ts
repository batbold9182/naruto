import { CHARACTER_BY_ID, JUTSU_BY_ID, type Character, type Jutsu, type StageAi } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { Player } from "../game/Player";
import { BOT_IDLE_RETRY_MS, BOT_START_DELAY_MS, Bot, chooseJutsu, scoreJutsu, type BotEvent } from "./Bot";

const jutsu = (id: string) => JUTSU_BY_ID.get(id) as Jutsu;
const view = { opponentLastElement: null, selfHpRatio: 1 } as const;
const perfect: StageAi = { signMs: 200, mistakeChance: 0, smartness: 1 };

/** Deterministic rng: always returns `value`. */
const always = (value: number) => () => value;

function botPlayer(characterId: string) {
  const p = new Player("bot");
  p.useCharacter(CHARACTER_BY_ID.get(characterId) as Character, 0);
  return p;
}

/** Run the bot from t=0 until `until`, calling tick every 50 ms. */
function run(bot: Bot, until: number, v: Parameters<Bot["tick"]>[1] = view): BotEvent[] {
  const events: BotEvent[] = [];
  for (let t = 0; t <= until; t += 50) events.push(...bot.tick(t, v));
  return events;
}

describe("scoreJutsu", () => {
  const ctx = { opponentLastElement: null, ownLastElement: null, selfHpRatio: 1 };

  it("prefers counters", () => {
    expect(scoreJutsu(jutsu("fireball"), { ...ctx, opponentLastElement: "wind" })).toBeGreaterThan(
      scoreJutsu(jutsu("fireball"), ctx),
    );
  });

  it("counts a burn as damage: Amaterasu (0 power, 100 burn) beats Itachi's fire jutsu", () => {
    expect(scoreJutsu(jutsu("amaterasu"), ctx)).toBe(100 - jutsu("amaterasu").chakraCost * 0.2); // burn 20/s × 5 s, minus chakra
    expect(scoreJutsu(jutsu("amaterasu"), ctx)).toBeGreaterThan(scoreJutsu(jutsu("ryuka"), ctx));
  });

  it("a counter boosts a burn's first tick only", () => {
    const countered = scoreJutsu(jutsu("amaterasu"), { ...ctx, opponentLastElement: "wind" });
    expect(countered - scoreJutsu(jutsu("amaterasu"), ctx)).toBe(20 * 0.5);
  });

  it("jutsus without a burn score as before", () => {
    expect(scoreJutsu(jutsu("fireball"), ctx)).toBe(jutsu("fireball").power - jutsu("fireball").chakraCost * 0.2);
  });

  it("values walls much more when HP is low", () => {
    expect(scoreJutsu(jutsu("earth_wall"), { ...ctx, selfHpRatio: 0.3 })).toBeGreaterThan(
      scoreJutsu(jutsu("earth_wall"), ctx) + 30,
    );
  });

  it("likes setting up a fusion, but not a fizzle", () => {
    const afterFire = { ...ctx, ownLastElement: "fire" as const };
    expect(scoreJutsu(jutsu("wind_blade"), afterFire)).toBeGreaterThan(scoreJutsu(jutsu("wind_blade"), ctx));
    expect(scoreJutsu(jutsu("water_wall"), afterFire)).toBe(scoreJutsu(jutsu("water_wall"), ctx));
  });
});

describe("chooseJutsu", () => {
  it("smart choice: the highest-scoring affordable jutsu", () => {
    const p = botPlayer("naruto");
    // Naruto at full chakra: Rasenshuriken (110 power) is the best
    expect(chooseJutsu(p, perfect, view, 0, always(0))?.id).toBe("rasenshuriken");
  });

  it("random choice when the smartness roll fails", () => {
    const p = botPlayer("naruto");
    const dumb: StageAi = { ...perfect, smartness: 0 };
    // rng 0.99 → fails the smartness roll and picks the last option
    expect(chooseJutsu(p, dumb, view, 0, always(0.99))).toBeDefined();
  });

  it("skips jutsus on cooldown or too expensive", () => {
    const p = botPlayer("kakashi"); // 80 chakra
    const options = new Set<string>();
    for (let i = 0; i < 20; i++) options.add(chooseJutsu(p, { ...perfect, smartness: 0 }, view, 0, () => i / 20)!.id);
    for (const id of options) expect(jutsu(id).chakraCost).toBeLessThanOrEqual(80);
  });

  it("returns undefined with no character", () => {
    expect(chooseJutsu(new Player("x"), perfect, view, 0, always(0))).toBeUndefined();
  });
});

describe("Bot", () => {
  it("waits for the start delay, then weaves signs at signMs and casts", () => {
    const p = botPlayer("sasuke");
    const bot = new Bot(p, perfect, 0, always(0));
    expect(bot.tick(BOT_START_DELAY_MS - 1, view)).toEqual([]);

    const events = run(bot, BOT_START_DELAY_MS + 5000);
    const firstCast = events.findIndex((e) => e.type === "cast");
    expect(firstCast).toBeGreaterThan(0);
    const cast = events[firstCast] as Extract<BotEvent, { type: "cast" }>;
    expect(cast.result.ok).toBe(true);
    // every sign before the cast belongs to the chosen jutsu, in order
    const signs = events.slice(0, firstCast).map((e) => (e as Extract<BotEvent, { type: "sign" }>).sign);
    expect(signs).toEqual(cast.jutsu.signs);
  });

  it("at a human pace it casts with the last sign and carries on without a rest", () => {
    const p = botPlayer("sasuke");
    const bot = new Bot(p, perfect, 0, always(0), "human");
    const times: { type: string; t: number }[] = [];
    for (let t = 0; t <= BOT_START_DELAY_MS + 3000; t += 50) {
      for (const e of bot.tick(t, view)) times.push({ type: e.type, t });
    }
    const cast = times.findIndex((e) => e.type === "cast");
    expect(times[cast - 1]).toEqual({ type: "sign", t: times[cast]!.t });
    expect(times[cast + 1]).toEqual({ type: "sign", t: times[cast]!.t + perfect.signMs });
  });

  it("a passive bot (dummy) never acts", () => {
    const bot = new Bot(botPlayer("naruto"), { ...perfect, passive: true }, 0, always(0));
    expect(run(bot, 10_000)).toEqual([]);
  });

  it("a fumbled sign abandons the jutsu (no cast from it)", () => {
    const p = botPlayer("sasuke");
    // mistakeChance 1: every sign is wrong, so it never completes a jutsu
    const bot = new Bot(p, { ...perfect, mistakeChance: 1 }, 0, always(0));
    const events = run(bot, 10_000);
    expect(events.some((e) => e.type === "sign")).toBe(true);
    expect(events.some((e) => e.type === "cast")).toBe(false);
  });

  it("idles and retries when nothing is affordable", () => {
    const p = new Player("bot");
    p.useCharacter(
      { id: "broke", name: "Broke", natures: [], maxHp: 50, hpRegenPerSec: 0, maxChakra: 0, chakraRegenPerSec: 0 },
      0,
    );
    const bot = new Bot(p, perfect, 0, always(0));
    expect(bot.tick(BOT_START_DELAY_MS, view)).toEqual([]);
    expect(bot.tick(BOT_START_DELAY_MS + BOT_IDLE_RETRY_MS - 1, view)).toEqual([]);
  });

  it("does nothing while knocked out", () => {
    const p = botPlayer("sasuke");
    p.takeDamage(999, 0);
    const bot = new Bot(p, perfect, 0, always(0));
    expect(bot.tick(BOT_START_DELAY_MS + 100, view)).toEqual([]);
  });
});
