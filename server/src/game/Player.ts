import {
  CHARACTER_BY_ID,
  FUSION_WINDOW_MS,
  NO_CHEATS,
  dealsDamage,
  secondCastCost,
  type Character,
  type DevCheats,
  type Element,
  type Jutsu,
  type PlayerSnapshot,
  type Sign,
} from "@naruto/shared";
import { checkCast, resolveFusion, type PreviousCast } from "./castJutsu";
import { Cooldowns } from "./Cooldowns";
import { Guards, type GuardTimer } from "./Guards";
import { Resources } from "./Resources";
import { SignBuffer, type TimedSign } from "./SignBuffer";
import type { CastResult, CastSuccess, Result } from "./types";

/** When a player's running timers end (server clock). */
export interface CombatTimers {
  cooldowns: Record<string, number>;
  guards: GuardTimer[];
  fusion: { jutsuId: string; until: number } | null;
  boosted: boolean;
}

/**
 * Authoritative state of one player (human or computer): their character plus resources,
 * signs, cooldowns, and combat state (last attack element, active guards).
 * Lives in memory on the server instance hosting the player.
 */
export class Player {
  private character: Character | null = null;
  private resources: Resources | null = null;
  private readonly signs = new SignBuffer();
  private readonly cooldowns = new Cooldowns();
  private lastCast: PreviousCast | null = null;
  private lastElementUsed: Element | null = null;
  /** Set by dodging a hit; used up by the next attack. */
  private nextAttackBoosted = false;
  readonly guards = new Guards();
  /** Dev test switches, set only by server/src/dev/cheats.ts (server started with --cheats). Off in normal play. */
  readonly cheats: DevCheats = { ...NO_CHEATS };

  constructor(readonly id: string) {}

  get characterId(): string | null {
    return this.character?.id ?? null;
  }

  get hasCharacter(): boolean {
    return this.character !== null;
  }

  /** The current character (null before one is picked). */
  get currentCharacter(): Character | null {
    return this.character;
  }

  /** Element of the most recent cast that wasn't a guard: what counters work against (null if none yet). */
  get lastElement(): Element | null {
    return this.lastElementUsed;
  }

  /** The cast the next one could fuse with (null if none, or it just fused). */
  get previousCast(): PreviousCast | null {
    return this.lastCast;
  }

  /** Signs made since the last cast, oldest first. */
  get recentSigns(): readonly TimedSign[] {
    return this.signs.timed;
  }

  snapshot(now = Date.now()): PlayerSnapshot {
    const r = this.resources;
    r?.tick(now);
    if (r?.knockedOut) this.clearDefenses(); // a burn can knock out between hits
    return {
      characterId: this.characterId,
      hp: Math.ceil(r?.hp ?? 0),
      maxHp: this.character?.maxHp ?? 0,
      chakra: Math.floor(r?.chakra ?? 0),
      maxChakra: this.character?.maxChakra ?? 0,
      knockedOut: r?.knockedOut ?? false,
      burning: r?.isBurning(now) ?? false,
      guards: this.guards.active(now),
      lastElement: this.lastElementUsed,
    };
  }

  /** The timers that are running at `now`. */
  combatTimers(now = Date.now()): CombatTimers {
    const { lastCast } = this;
    const until = (lastCast?.ts ?? 0) + FUSION_WINDOW_MS;
    const canFuse = lastCast && lastCast.jutsu.element !== "none" && now <= until;
    return {
      cooldowns: this.cheats.noCooldowns ? {} : this.cooldowns.running(now),
      guards: this.guards.timers(now),
      fusion: canFuse ? { jutsuId: lastCast.jutsu.id, until } : null,
      boosted: this.nextAttackBoosted,
    };
  }

  /** Picking a character resets HP, chakra, cooldowns, the sign buffer and combat state. */
  selectCharacter(characterId: string, now = Date.now()): Result {
    const character = CHARACTER_BY_ID.get(characterId);
    if (!character) return { ok: false, reason: "unknown character" };
    this.useCharacter(character, now);
    return { ok: true };
  }

  /** Like selectCharacter, but takes any Character — e.g. a training dummy that isn't in the roster. */
  useCharacter(character: Character, now = Date.now()): void {
    this.character = character;
    this.resources = new Resources(character, now);
    this.cooldowns.clear();
    this.resetCombo();
    this.lastElementUsed = null;
    this.clearDefenses();
  }

  /** Full HP/chakra and a clean slate with the same character (start/end of a battle). */
  reset(now = Date.now()): void {
    if (this.character) this.useCharacter(this.character, now);
  }

  isOnCooldown(jutsuId: string, now = Date.now()): boolean {
    return this.cooldowns.isOnCooldown(jutsuId, now);
  }

  addSign(sign: Sign, now = Date.now()): Result {
    this.resources?.tick(now);
    if (this.resources?.knockedOut) return { ok: false, reason: "knocked out" };
    return this.signs.add(sign, now);
  }

  cast(jutsuId: string, now = Date.now()): CastResult {
    const { character, resources } = this;
    if (!character || !resources) return { ok: false, reason: "no character selected" };

    resources.tick(now);
    if (resources.knockedOut) return { ok: false, reason: "knocked out" };

    const { freeChakra, noCooldowns } = this.cheats;
    const check = checkCast(jutsuId, {
      character,
      signs: this.signs.signs,
      isOnCooldown: (id) => !noCooldowns && this.cooldowns.isOnCooldown(id, now),
      chakra: freeChakra ? Infinity : resources.chakra,
    });
    if (!check.ok) return check;

    const { jutsu } = check;
    const startedAt = this.signs.startOfLast(jutsu.signs.length) ?? now;
    const { result, chakraCost } = this.tryFusion(
      character,
      jutsu,
      startedAt,
      freeChakra ? Infinity : resources.chakra,
    );
    if (!freeChakra) resources.spendChakra(chakraCost);
    if (!noCooldowns) this.cooldowns.start(jutsu.id, jutsu.cooldownMs, now);
    this.signs.clear();
    // The fused jutsu replaces this one, so a wall that fused doesn't go up.
    const guardKept = this.guards.raise(result.jutsu, now);

    if (guardKept) result.guardKept = guardKept;
    // A fused jutsu can't chain into another fusion.
    this.lastCast = result.fusedFrom ? null : { jutsu, ts: now };
    // Guards don't change what you can be countered with.
    if (!result.jutsu.guard) this.lastElementUsed = result.jutsu.element;

    if (!this.nextAttackBoosted || !dealsDamage(result.jutsu)) return result;
    this.nextAttackBoosted = false;
    return { ...result, boosted: true };
  }

  /** Fuse `jutsu` with the last cast if the elements, the timing and the chakra allow it. Otherwise it's cast normally. */
  private tryFusion(
    character: Character,
    jutsu: Jutsu,
    startedAt: number,
    chakra: number,
  ): { result: CastSuccess; chakraCost: number } {
    const { lastCast } = this;
    const result = resolveFusion(lastCast, jutsu, startedAt);
    // A fizzle does nothing, so it costs nothing extra.
    if (!lastCast || !result.fusedFrom || !dealsDamage(result.jutsu)) return { result, chakraCost: jutsu.chakraCost };

    const chakraCost = secondCastCost(character, lastCast.jutsu, jutsu);
    if (chakra >= chakraCost) return { result, chakraCost };
    return { result: { ok: true, jutsu, tooLittleToFuse: true }, chakraCost: jutsu.chakraCost };
  }

  /** Returns false if the hit didn't land (no character, non-positive damage, or already knocked out). */
  takeDamage(amount: number, now = Date.now()): boolean {
    if (!this.resources) return false;
    // God mode: the hit still lands (effects, counters, the log) but takes no HP.
    if (this.cheats.godMode) {
      this.resources.tick(now);
      return amount > 0 && !this.resources.knockedOut;
    }
    const hit = this.resources.takeDamage(amount, now);
    if (hit.knockedOut) this.resetCombo();
    return hit.landed;
  }

  /** Dodged a hit: the next attack does DODGE_BOOST damage. */
  boostNextAttack(): void {
    this.nextAttackBoosted = true;
  }

  private clearDefenses(): void {
    this.guards.clear();
    this.nextAttackBoosted = false;
  }

  private resetCombo(): void {
    this.signs.clear();
    this.lastCast = null;
  }

  /** When on, HP stops at 1 so this player can't be knocked out (practice fights and a dev cheat). */
  setUndying(on: boolean): void {
    this.resources?.setMinHp(on ? 1 : 0);
  }

  /** Set the player on fire: `perSec` HP per second for `durationMs` (replaces a running burn). */
  ignite(perSec: number, durationMs: number, now = Date.now()): void {
    if (this.cheats.godMode) return;
    this.resources?.ignite(perSec, durationMs, now);
  }
}
