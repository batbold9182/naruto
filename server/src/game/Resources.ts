import { KO_RESPAWN_MS, type Character } from "@naruto/shared";

/**
 * HP and chakra for one character, with time-based regen and knockout/respawn.
 * Call tick(now) before reading values; every method that takes `now` ticks first.
 */
export class Resources {
  private hpValue: number;
  private chakraValue: number;
  private updatedAt: number;
  /** 0 = not knocked out; otherwise the time the player respawns. */
  private respawnAt = 0;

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

  /** Advance regen / respawn to `now`. */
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
    this.updatedAt = now;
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

    this.hpValue = Math.max(0, this.hpValue - amount);
    if (this.hpValue === 0) {
      this.respawnAt = now + KO_RESPAWN_MS;
      return { landed: true, knockedOut: true };
    }
    return { landed: true, knockedOut: false };
  }

  private refill(now: number): void {
    this.hpValue = this.character.maxHp;
    this.chakraValue = this.character.maxChakra;
    this.respawnAt = 0;
    this.updatedAt = now;
  }
}
