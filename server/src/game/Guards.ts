// A player's active guards. Two can be up at once: a dodge (Substitution), which is used first, and one that
// absorbs damage (Clone or a wall). Pure state with the clock passed in, like the rest of game/.
import type { Element, Jutsu } from "@naruto/shared";

export interface BlockResult {
  /** The whole hit missed. */
  dodged: boolean;
  /** Damage the guard took instead of the player. */
  absorbed: number;
  /** A wall was used up by this hit. */
  broke: boolean;
}

/** A guard that's up. `left`: damage it can still take, or null for a dodge. */
export interface GuardTimer {
  jutsuId: string;
  left: number | null;
  until: number;
}

interface Absorber {
  jutsuId: string;
  /** Damage it can still take. */
  left: number;
  until: number;
  /** A decoy is gone after one hit, even if it could take more. */
  singleUse: boolean;
  doubleAgainst: Element | undefined;
}

export class Guards {
  private dodge: { jutsuId: string; until: number } | null = null;
  private absorber: Absorber | null = null;

  /**
   * Put up `jutsu`'s guard (if it has one). A weaker absorbing guard never replaces a stronger one: then this
   * returns the jutsu id of the guard that stays, otherwise null.
   */
  raise(jutsu: Jutsu, now: number): string | null {
    const { guard } = jutsu;
    if (!guard) return null;
    this.expire(now);
    const until = now + guard.durationMs;
    if (guard.kind === "dodge") {
      this.dodge = { jutsuId: jutsu.id, until };
      return null;
    }
    if (this.absorber && this.absorber.left > guard.absorbs) return this.absorber.jutsuId;
    this.absorber = {
      jutsuId: jutsu.id,
      left: guard.absorbs,
      until,
      singleUse: guard.kind === "decoy",
      doubleAgainst: guard.doubleAgainst,
    };
    return null;
  }

  /** A hit of `damage` arrives: use the guards up against it. */
  block(damage: number, element: Element, now: number): BlockResult {
    this.expire(now);
    if (this.dodge) {
      this.dodge = null;
      return { dodged: true, absorbed: 0, broke: false };
    }
    const guard = this.absorber;
    if (!guard) return { dodged: false, absorbed: 0, broke: false };

    const strength = element === guard.doubleAgainst ? 2 : 1;
    const absorbed = Math.min(damage, guard.left * strength);
    guard.left -= absorbed / strength;
    if (guard.singleUse || guard.left <= 0) this.absorber = null;
    return { dodged: false, absorbed, broke: !guard.singleUse && guard.left <= 0 };
  }

  /** Jutsu ids of the guards that are up. */
  active(now: number): string[] {
    return this.timers(now).map((guard) => guard.jutsuId);
  }

  /** The guards that are up: a wall or Clone first, then the dodge. */
  timers(now: number): GuardTimer[] {
    this.expire(now);
    const { absorber, dodge } = this;
    const timers: GuardTimer[] = [];
    if (absorber) timers.push({ jutsuId: absorber.jutsuId, left: Math.ceil(absorber.left), until: absorber.until });
    if (dodge) timers.push({ ...dodge, left: null });
    return timers;
  }

  clear(): void {
    this.dodge = null;
    this.absorber = null;
  }

  private expire(now: number): void {
    if (this.dodge && now >= this.dodge.until) this.dodge = null;
    if (this.absorber && now >= this.absorber.until) this.absorber = null;
  }
}
