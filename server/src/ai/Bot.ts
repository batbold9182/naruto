// The computer opponent. It plays through a normal Player — same signs, cooldowns and chakra
// as a human — so it can't cheat, and the human can watch it weave and react.
import { FUSION_WINDOW_MS, JUTSU_BY_ID, SIGNS, dealsDamage, type Jutsu, type Sign, type StageAi } from "@naruto/shared";
import type { Player } from "../game/Player";
import type { CastResult } from "../game/types";
import { chooseFusion, chooseJutsu } from "./choose";
import { castBecomes } from "./fusing";
import { chooseGuard, predictAttack } from "./read";
import type { BotView } from "./view";

/** Short pause after "Start!" before the opponent's first move (the client already showed a 3-2-1). */
export const BOT_START_DELAY_MS = 800;
/** How long to wait before re-checking when nothing is affordable. */
export const BOT_IDLE_RETRY_MS = 400;

/**
 * "opponent": pauses before casting and rests afterwards, so the player has time to react.
 * "human": casts with the last sign and carries on, like a real player (used to simulate one, see balance/).
 */
export type BotPace = "opponent" | "human";

export type BotEvent = { type: "sign"; sign: Sign } | { type: "cast"; jutsu: Jutsu; result: CastResult };

function wrongSign(correct: Sign, rng: () => number): Sign {
  const others = SIGNS.filter((s) => s !== correct);
  return others[Math.floor(rng() * others.length)] ?? correct;
}

/** Signs of time around an opponent's cast: one before it, two after. */
const PAUSE_SIGNS = 1;
const REST_SIGNS = 2;
/** Between the two jutsus of a planned fusion it rests at most this long, to stay within the fusion window. */
const MAX_FUSION_REST_MS = FUSION_WINDOW_MS - 200;

interface Plan {
  jutsu: Jutsu;
  /** Signs made so far. */
  index: number;
  /** A guard against an attack that's coming: no time for pauses, and nothing interrupts it. */
  reaction: boolean;
}

export class Bot {
  private plan: Plan | null = null;
  /** The second jutsu of a planned fusion. */
  private fuseWith: Jutsu | null = null;
  /** How many jutsus of its script it has started. */
  private scripted = 0;
  private nextActionAt: number;
  private lastSignAt = -Infinity;
  /** The last attack it could have noticed, and whether it did. */
  private noticed = { key: "", yes: false };

  constructor(
    private readonly player: Player,
    private readonly ai: StageAi,
    private readonly startAt: number,
    private readonly rng: () => number = Math.random,
    private readonly pace: BotPace = "opponent",
  ) {
    this.nextActionAt = startAt + BOT_START_DELAY_MS;
  }

  /** Advance to `now`: at most one sign and one cast per call. */
  tick(now: number, view: BotView): BotEvent[] {
    if (this.ai.passive || now < this.startAt + BOT_START_DELAY_MS) return [];
    if (this.player.snapshot(now).knockedOut) {
      this.plan = null;
      this.fuseWith = null;
      return [];
    }

    this.react(now, view);
    if (now < this.nextActionAt) return [];

    if (!this.plan) {
      const jutsu = this.choose(now, view);
      if (!jutsu) {
        this.nextActionAt = now + BOT_IDLE_RETRY_MS;
        return [];
      }
      this.plan = { jutsu, index: 0, reaction: false };
    }
    return this.act(this.plan, now);
  }

  /** Attack coming? Drop the current jutsu and guard, if it notices, is in time and it's worth it. */
  private react(now: number, view: BotView): void {
    const { reads = 0, signMs } = this.ai;
    if (reads === 0 || this.plan?.reaction) return;
    // One sign from done: finish it.
    if (this.plan && this.plan.jutsu.signs.length - this.plan.index <= 1) return;

    // A simulated player ("human") fights an opponent, which pauses before it casts.
    const attack = predictAttack(view, now, this.pace === "human" ? PAUSE_SIGNS : 0);
    if (!attack) return;
    if (attack.key !== this.noticed.key) this.noticed = { key: attack.key, yes: this.rng() < reads };
    if (!this.noticed.yes) return;

    const nextSignAt = Math.max(now, this.lastSignAt + signMs);
    const guard = chooseGuard(this.player, attack, { now, signMs, nextSignAt, signsLost: this.plan?.index ?? 0 });
    if (!guard) return;
    this.plan = { jutsu: guard, index: 0, reaction: true };
    this.fuseWith = null;
    this.nextActionAt = nextSignAt;
  }

  private choose(now: number, view: BotView): Jutsu | undefined {
    const { signMs, smartness, fuses = 0, script } = this.ai;
    if (script) return this.nextInScript(script, now);

    const restSigns = this.pace === "human" ? 0 : PAUSE_SIGNS + REST_SIGNS;
    const situation = { self: this.player, view, now, signMs, restSigns };

    const second = this.fuseWith;
    this.fuseWith = null;
    if (second && this.canFuse(second, now)) return second;

    if (fuses > 0 && this.rng() < fuses) {
      const pair = chooseFusion(situation);
      if (pair) {
        this.fuseWith = pair[1];
        return pair[0];
      }
    }
    return chooseJutsu(situation, smartness, this.rng);
  }

  /** The script's next jutsu, once it's off cooldown and affordable. */
  private nextInScript(script: readonly string[], now: number): Jutsu | undefined {
    const jutsu = JUTSU_BY_ID.get(script[this.scripted % script.length] ?? "");
    if (!jutsu || this.player.isOnCooldown(jutsu.id, now)) return undefined;
    if (this.player.snapshot(now).chakra < jutsu.chakraCost) return undefined;
    this.scripted++;
    return jutsu;
  }

  /** Whether `jutsu` still completes the planned fusion if it starts now. */
  private canFuse(jutsu: Jutsu, now: number): boolean {
    const { currentCharacter, previousCast } = this.player;
    if (!currentCharacter || this.player.isOnCooldown(jutsu.id, now)) return false;
    // It keeps regaining chakra while it weaves.
    const weaveSec = (jutsu.signs.length * this.ai.signMs) / 1000;
    const chakra = this.player.snapshot(now).chakra + weaveSec * currentCharacter.chakraRegenPerSec;
    const cast = castBecomes(currentCharacter, chakra, previousCast, jutsu, now);
    return cast !== jutsu && dealsDamage(cast);
  }

  /** Make the plan's next sign, or cast it. */
  private act(plan: Plan, now: number): BotEvent[] {
    const { signMs, mistakeChance } = this.ai;
    const { jutsu } = plan;
    const correct = jutsu.signs[plan.index];
    if (!correct) {
      const restMs = REST_SIGNS * signMs;
      return [this.cast(jutsu, now, this.fuseWith ? Math.min(restMs, MAX_FUSION_REST_MS) : restMs)];
    }

    const fumbled = this.rng() < mistakeChance;
    const sign = fumbled ? wrongSign(correct, this.rng) : correct;
    this.player.addSign(sign, now);
    this.lastSignAt = now;
    plan.index++;
    this.nextActionAt = now + signMs;
    const event: BotEvent = { type: "sign", sign };
    if (fumbled) {
      // Notices the mistake, pauses, and starts a new jutsu.
      this.plan = null;
      this.fuseWith = null;
      this.nextActionAt = now + signMs * 2;
      return [event];
    }
    const castsNow = (this.pace === "human" || plan.reaction) && plan.index === jutsu.signs.length;
    return castsNow ? [event, this.cast(jutsu, now, signMs)] : [event];
  }

  /** `restMs`: how long until the next jutsu's first sign. */
  private cast(jutsu: Jutsu, now: number, restMs: number): BotEvent {
    const result = this.player.cast(jutsu.id, now);
    this.plan = null;
    this.nextActionAt = now + restMs;
    return { type: "cast", jutsu, result };
  }
}
