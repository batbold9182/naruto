/** Per-jutsu cooldown timers. */
export class Cooldowns {
  private readyAt = new Map<string, number>();

  isOnCooldown(jutsuId: string, now: number): boolean {
    return (this.readyAt.get(jutsuId) ?? 0) > now;
  }

  start(jutsuId: string, durationMs: number, now: number): void {
    this.readyAt.set(jutsuId, now + durationMs);
  }

  clear(): void {
    this.readyAt.clear();
  }
}
