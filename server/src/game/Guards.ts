// A player's active guards. Two can be up at once: a dodge (Substitution), which is used first, and one that
// absorbs damage (Clone or a wall). Pure state with the clock passed in, like the rest of game/.
import type { Element, Jutsu } from "@naruto/shared";

export interface BlockResult {
  /** The whole hit missed. */
  dodged: boolean;
  /** Damage the guard took instead of the player. */
  absorbed: number;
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

  /** Put up `jutsu`'s guard (if it has one). A weaker absorbing guard never replaces a stronger one. */
  raise(jutsu: Jutsu, now: number): void {
    const { guard } = jutsu;
    if (!guard) return;
    this.expire(now);
    const until = now + guard.durationMs;
    if (guard.kind === "dodge") {
      this.dodge = { jutsuId: jutsu.id, until };
      return;
    }
    if (this.absorber && this.absorber.left > guard.absorbs) return;
    this.absorber = {
      jutsuId: jutsu.id,
      left: guard.absorbs,
      until,
      singleUse: guard.kind === "decoy",
      doubleAgainst: guard.doubleAgainst,
    };
  }

  /** A hit of `damage` arrives: use the guards up against it. */
  block(damage: number, element: Element, now: number): BlockResult {
    this.expire(now);
    if (this.dodge) {
      this.dodge = null;
      return { dodged: true, absorbed: 0 };
    }
    const guard = this.absorber;
    if (!guard) return { dodged: false, absorbed: 0 };

    const strength = element === guard.doubleAgainst ? 2 : 1;
    const absorbed = Math.min(damage, guard.left * strength);
    guard.left -= absorbed / strength;
    if (guard.singleUse || guard.left <= 0) this.absorber = null;
    return { dodged: false, absorbed };
  }

  /** Jutsu ids of the guards that are up. */
  active(now: number): string[] {
    this.expire(now);
    return [this.absorber?.jutsuId, this.dodge?.jutsuId].filter((id) => id !== undefined);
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
