import { HIT_DELAY_MS, type StageAi } from "@naruto/shared";
import { describe, expect, it } from "vitest";
import { Player } from "../game/Player";
import { BOT_IDLE_RETRY_MS, BOT_START_DELAY_MS, Bot, type BotEvent } from "./Bot";
import { botPlayer, jutsu, viewOf } from "../test/botView";
import type { BotView } from "./view";

const view = viewOf();
const perfect: StageAi = { signMs: 200, mistakeChance: 0, smartness: 1 };

/** Deterministic rng: always returns `value`. */
const always = (value: number) => () => value;

/** Run the bot from t=0 until `until`, calling tick every 50 ms. */
function run(bot: Bot, until: number, v: BotView = view): BotEvent[] {
  const events: BotEvent[] = [];
  for (let t = 0; t <= until; t += 50) events.push(...bot.tick(t, v));
  return events;
}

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

  it("with a script it casts those jutsus in turn, over and over", () => {
    const script = ["kunai_throw", "shuriken_barrage"];
    const bot = new Bot(botPlayer("genin"), { ...perfect, script }, 0, always(0.99));
    const casts = run(bot, 15_000).flatMap((e) => (e.type === "cast" && e.result.ok ? e.jutsu.id : []));
    expect(casts.length).toBeGreaterThanOrEqual(4);
    expect(casts).toEqual(casts.map((_, i) => script[i % 2]));
  });

  it("waits for a scripted jutsu that isn't ready instead of skipping it", () => {
    const player = botPlayer("genin");
    const bot = new Bot(player, { ...perfect, script: ["clone", "kunai_throw"] }, 0, always(0));
    const casts = run(bot, 9_000).flatMap((e) => (e.type === "cast" ? e.jutsu.id : []));
    expect(casts).toEqual(["clone", "kunai_throw"]); // Clone needs 10 s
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

  describe("reading the player", () => {
    const attack = [{ jutsu: jutsu("rasenshuriken"), landsAt: 1500 + HIT_DELAY_MS }];
    /** Gaara weaves from 0.8 s on; a Rasenshuriken is cast at 1.5 s. */
    function guardsUp(ai: Partial<StageAi>, rng = always(0)) {
      const p = botPlayer("gaara");
      const bot = new Bot(p, { ...perfect, signMs: 300, ...ai }, 0, rng);
      for (let t = 0; t <= 2250; t += 50) bot.tick(t, t < 1500 ? view : viewOf({}, attack));
      return p.guards.active(2250);
    }

    it("stops weaving and dodges an attack in the air", () => {
      expect(guardsUp({ reads: 1 })).toEqual(["substitution"]);
    });

    it("without the skill, or if it doesn't notice, it carries on", () => {
      expect(guardsUp({})).toEqual([]);
      expect(guardsUp({ reads: 0.5 }, always(0.6))).toEqual([]);
    });

    it("can't be faster than its own hands", () => {
      expect(guardsUp({ reads: 1, signMs: 900 })).toEqual([]);
    });
  });

  it("fuses on purpose", () => {
    const p = botPlayer("kakashi");
    const events = run(new Bot(p, { ...perfect, signMs: 600, fuses: 1 }, 0, always(0)), 12_000);
    const casts = events.filter((e) => e.type === "cast").map((e) => e.result);
    expect(casts[1]).toMatchObject({ ok: true, fusedFrom: expect.any(Array) });
  });
});
