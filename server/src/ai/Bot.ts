// The computer opponent. It plays through a normal Player — same signs, cooldowns and chakra
// as a human — so it can't cheat, and the human can watch it weave and react.
import { SIGNS, beats, findFusion, jutsusFor, type Element, type Jutsu, type Sign, type StageAi } from "@naruto/shared";
import type { Player } from "../game/Player";
import type { CastResult } from "../game/types";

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

/** What the bot knows about the fight when deciding. */
export interface BotView {
  /** Element the human used last (for counters). */
  opponentLastElement: Element | null;
  /** Bot's own HP / max HP, 0..1. */
  selfHpRatio: number;
}

/** Higher = better move. Pure, so difficulty tuning is testable. */
export function scoreJutsu(
  jutsu: Jutsu,
  ctx: {
    opponentLastElement: Element | null;
    /** Element of the bot's last cast, if the next one can fuse with it. */
    ownLastElement: Element | null;
    selfHpRatio: number;
  },
): number {
  const burnDamage = jutsu.burn ? (jutsu.burn.damagePerSec * jutsu.burn.durationMs) / 1000 : 0;
  let score = jutsu.power + burnDamage;
  if (ctx.opponentLastElement && beats(jutsu.element, ctx.opponentLastElement))
    score += (jutsu.power + (jutsu.burn?.damagePerSec ?? 0)) * 0.5;
  if (jutsu.guard) score += ctx.selfHpRatio < 0.5 ? 45 : 5;
  const fusion = ctx.ownLastElement ? findFusion(ctx.ownLastElement, jutsu.element) : undefined;
  if (fusion && fusion.result !== "fizzle") score += 25;
  return score - jutsu.chakraCost * 0.2;
}

/** Pick an affordable, off-cooldown jutsu: the best one with probability `smartness`, else a random one. */
export function chooseJutsu(
  player: Player,
  ai: StageAi,
  view: BotView,
  now: number,
  rng: () => number,
): Jutsu | undefined {
  const character = player.currentCharacter;
  if (!character) return undefined;
  const chakra = player.snapshot(now).chakra;
  const options = jutsusFor(character).filter((j) => j.chakraCost <= chakra && !player.isOnCooldown(j.id, now));
  if (options.length === 0) return undefined;

  if (rng() < ai.smartness) {
    const ctx = { ...view, ownLastElement: player.comboElement };
    return options.reduce((best, j) => (scoreJutsu(j, ctx) > scoreJutsu(best, ctx) ? j : best));
  }
  return options[Math.floor(rng() * options.length)];
}

function wrongSign(correct: Sign, rng: () => number): Sign {
  const others = SIGNS.filter((s) => s !== correct);
  return others[Math.floor(rng() * others.length)] ?? correct;
}

export class Bot {
  private plan: { jutsu: Jutsu; index: number } | null = null;
  private nextActionAt: number;

  constructor(
    private readonly player: Player,
    private readonly ai: StageAi,
    startAt: number,
    private readonly rng: () => number = Math.random,
    private readonly pace: BotPace = "opponent",
  ) {
    this.nextActionAt = startAt + BOT_START_DELAY_MS;
  }

  /** Advance to `now`: at most one sign and one cast per call. */
  tick(now: number, view: BotView): BotEvent[] {
    if (this.ai.passive || now < this.nextActionAt) return [];
    if (this.player.snapshot(now).knockedOut) {
      this.plan = null;
      return [];
    }

    if (!this.plan) {
      const jutsu = chooseJutsu(this.player, this.ai, view, now, this.rng);
      if (!jutsu) {
        this.nextActionAt = now + BOT_IDLE_RETRY_MS;
        return [];
      }
      this.plan = { jutsu, index: 0 };
    }

    const { jutsu } = this.plan;
    if (this.plan.index < jutsu.signs.length) {
      const correct = jutsu.signs[this.plan.index]!;
      const fumbled = this.rng() < this.ai.mistakeChance;
      const sign = fumbled ? wrongSign(correct, this.rng) : correct;
      this.player.addSign(sign, now);
      this.plan.index++;
      this.nextActionAt = now + this.ai.signMs;
      if (fumbled) {
        // Notices the mistake, pauses, and starts a new jutsu.
        this.plan = null;
        this.nextActionAt = now + this.ai.signMs * 2;
      }
      const event: BotEvent = { type: "sign", sign };
      const castsNow = this.pace === "human" && this.plan?.index === jutsu.signs.length;
      return castsNow ? [event, this.cast(jutsu, now, this.ai.signMs)] : [event];
    }

    return [this.cast(jutsu, now, this.ai.signMs * 2)];
  }

  /** `restMs`: how long until the next jutsu's first sign. */
  private cast(jutsu: Jutsu, now: number, restMs: number): BotEvent {
    const result = this.player.cast(jutsu.id, now);
    this.plan = null;
    this.nextActionAt = now + restMs;
    return { type: "cast", jutsu, result };
  }
}
