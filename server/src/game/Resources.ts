import { KO_RESPAWN_MS, type Character } from "@naruto/shared";
/**
 * HP and chakra for one character, with time-based regen, a burn (damage over time) and knockout/respawn.
 * Call tick(now) before reading values; every method that takes `now` ticks first.
 */
export class Resources {
  private hpValue: number;
  private chakraValue: number;
  private updatedAt: number;
  /** 0 = not knocked out; otherwise the time the player respawns. */
  private respawnAt = 0;
  /** Damage over time (Amaterasu): `perSec` HP per second until `until`. A new burn replaces the old one. */
  private burn = { perSec: 0, until: 0 };
  /** Lowest HP that damage and burns can reach. 0 normally; 1 = can't be knocked out (dev cheat). */
  private minHp = 0;

  constructor(
    private readonly character: Character,
    now: number,
  ) {
    this.hpValue = character.maxHp;
    this.chakraValue = character.maxChakra;
    this.updatedAt = now;
  }

  get hp(): number {
    return this.hpValue;
  }

  get chakra(): number {
    return this.chakraValue;
  }

  get knockedOut(): boolean {
    return this.respawnAt > 0;
  }

  /** 1 makes this character impossible to knock out (HP stops at 1); 0 is normal. */
  setMinHp(minHp: 0 | 1): void {
    this.minHp = minHp;
  }

  /** Whether a burn is still running at `now` (the arena draws flames while it is). */
  isBurning(now: number): boolean {
    return now < this.burn.until;
  }

  /** Advance regen, burn and respawn to `now`. */
  tick(now: number): void {
    const c = this.character;
    if (this.respawnAt) {
      if (now < this.respawnAt) {
        this.updatedAt = now; // no regen while knocked out
        return;
      }
      this.refill(this.respawnAt);
    }
    const elapsedSec = Math.max(0, now - this.updatedAt) / 1000;
    this.hpValue = Math.min(c.maxHp, this.hpValue + elapsedSec * c.hpRegenPerSec);
    this.chakraValue = Math.min(c.maxChakra, this.chakraValue + elapsedSec * c.chakraRegenPerSec);
    this.applyBurn(now);
    this.updatedAt = now;
  }

  /**
   * Start a burn, or replace the running one (they never stack). Does nothing while knocked out.
   * The damage arrives over the next `durationMs` through tick().
   */
  ignite(perSec: number, durationMs: number, now: number): void {
    this.tick(now);
    if (this.respawnAt || perSec <= 0 || durationMs <= 0) return;
    this.burn = { perSec, until: now + durationMs };
  }

  /** Caller must check affordability first. */
  spendChakra(amount: number): void {
    this.chakraValue -= amount;
  }

  /**
   * Returns whether the hit landed and whether it knocked the player out.
   * Hits don't land while already knocked out.
   */
  takeDamage(amount: number, now: number): { landed: boolean; knockedOut: boolean } {
    if (amount <= 0) return { landed: false, knockedOut: false };
    this.tick(now);
    if (this.respawnAt) return { landed: false, knockedOut: false };

    this.hpValue = Math.max(this.minHp, this.hpValue - amount);
    if (this.hpValue === 0) {
      this.knockOut(now);
      return { landed: true, knockedOut: true };
    }
    return { landed: true, knockedOut: false };
  }

  /** Burn damage for the time between the last tick and `now`, but never past the burn's end. Needs the old updatedAt. */
  private applyBurn(now: number): void {
    const end = Math.min(now, this.burn.until);
    const seconds = (end - this.updatedAt) / 1000;
    if (seconds <= 0) return;
    this.hpValue = Math.max(this.minHp, this.hpValue - this.burn.perSec * seconds);
    if (this.hpValue === 0) this.knockOut(now);
  }

  /** HP hit 0: start the respawn timer. A KO also puts out any burn. */
  private knockOut(now: number): void {
    this.respawnAt = now + KO_RESPAWN_MS;
    this.burn = { perSec: 0, until: 0 };
  }

  private refill(now: number): void {
    this.hpValue = this.character.maxHp;
    this.chakraValue = this.character.maxChakra;
    this.respawnAt = 0;
    this.updatedAt = now;
  }
}
