// Attacks on their way to a target. A cast launches a hit; it lands HIT_DELAY_MS later, and only then are
// counters, guards and damage worked out, so the target has time to react. Rooms call `land` often.
import { DODGE_BOOST, HIT_DELAY_MS, dealsDamage, type HitLanded, type Jutsu } from "@naruto/shared";
import { applyHit } from "./applyHit";
import type { Player } from "./Player";
import type { CastSuccess } from "./types";

interface FlyingHit {
  caster: Player;
  target: Player;
  cast: CastSuccess;
  landsAt: number;
}

export class FlyingHits {
  /** In landing order: every hit flies for the same time. */
  private hits: FlyingHit[] = [];

  /** Send a cast at `target`. Jutsus that do no damage (guards) launch nothing. */
  launch(caster: Player, target: Player, cast: CastSuccess, now: number): void {
    if (!dealsDamage(cast.jutsu)) return;
    this.hits.push({ caster, target, cast, landsAt: now + HIT_DELAY_MS });
  }

  /**
   * Land every hit that's due and return the ones that connected, in order. A hit whose caster has been
   * knocked out since is lost, so when two fighters attack at once, the first hit to land wins.
   */
  land(now: number): HitLanded[] {
    const due = this.hits.filter((hit) => hit.landsAt <= now);
    if (due.length === 0) return [];
    this.hits = this.hits.filter((hit) => hit.landsAt > now);

    const landed: HitLanded[] = [];
    for (const { caster, target, cast } of due) {
      if (caster.snapshot(now).knockedOut) continue;
      const hit = applyHit(cast.jutsu, target, now, cast.boosted ? DODGE_BOOST : 1);
      if (!hit.landed) continue;
      landed.push({
        byPlayerId: caster.id,
        targetId: target.id,
        jutsuId: cast.jutsu.id,
        damage: hit.damage,
        hp: hit.after.hp,
        knockedOut: hit.after.knockedOut,
        counter: hit.counter,
        absorbed: hit.absorbed,
        dodged: hit.dodged,
        shieldBroken: hit.shieldBroken,
      });
    }
    return landed;
  }

  /** Attacks on their way to `target`, in landing order. */
  flyingAt(target: Player): { jutsu: Jutsu; landsAt: number }[] {
    return this.hits
      .filter((hit) => hit.target === target)
      .map(({ cast, landsAt }) => ({ jutsu: cast.jutsu, landsAt }));
  }

  /** Drop every hit from or at `player` (they left). */
  cancelFor(player: Player): void {
    this.hits = this.hits.filter((hit) => hit.caster !== player && hit.target !== player);
  }

  clear(): void {
    this.hits = [];
  }
}
