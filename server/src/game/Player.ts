import {
  CHARACTER_BY_ID,
  NO_CHEATS,
  type Character,
  type DefenseState,
  type DevCheats,
  type Element,
  type PlayerSnapshot,
  type Sign,
} from "@naruto/shared";
import { checkCast, resolveFusion, type PreviousCast } from "./castJutsu";
import { Cooldowns } from "./Cooldowns";
import { Resources } from "./Resources";
import { SignBuffer } from "./SignBuffer";
import type { CastResult, Result } from "./types";

/**
 * Authoritative state of one player (human or computer): their character plus resources,
 * signs, cooldowns, and combat state (last element used, active guard).
 * Lives in memory on the server instance hosting the player.
 */
export class Player {
  private character: Character | null = null;
  private resources: Resources | null = null;
  private readonly signs = new SignBuffer();
  private readonly cooldowns = new Cooldowns();
  private lastCast: PreviousCast | null = null;
  private lastElementUsed: Element | null = null;
  private guard = { reduction: 0, until: 0 };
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

  /** Element of the most recent successful cast (null if none since the last reset). */
  get lastElement(): Element | null {
    return this.lastElementUsed;
  }

  snapshot(now = Date.now()): PlayerSnapshot {
    const r = this.resources;
    r?.tick(now);
    return {
      characterId: this.characterId,
      hp: Math.ceil(r?.hp ?? 0),
      maxHp: this.character?.maxHp ?? 0,
      chakra: Math.floor(r?.chakra ?? 0),
      maxChakra: this.character?.maxChakra ?? 0,
      knockedOut: r?.knockedOut ?? false,
      burning: r?.isBurning(now) ?? false,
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
    this.guard = { reduction: 0, until: 0 };
  }

  /** Full HP/chakra and a clean slate with the same character (start/end of a battle). */
  reset(now = Date.now()): void {
    if (this.character) this.useCharacter(this.character, now);
  }

  isOnCooldown(jutsuId: string, now = Date.now()): boolean {
    return this.cooldowns.isOnCooldown(jutsuId, now);
  }

  /** What an incoming hit has to get through right now. */
  defense(now = Date.now()): DefenseState {
    return {
      lastElement: this.lastElementUsed,
      guardReduction: now < this.guard.until ? this.guard.reduction : 0,
    };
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
    if (!freeChakra) resources.spendChakra(jutsu.chakraCost);
    if (!noCooldowns) this.cooldowns.start(jutsu.id, jutsu.cooldownMs, now);
    const startedAt = this.signs.startOfLast(jutsu.signs.length) ?? now;
    this.signs.clear();
    if (jutsu.guard) this.guard = { reduction: jutsu.guard.reduction, until: now + jutsu.guard.durationMs };

    const result = resolveFusion(this.lastCast, jutsu, startedAt);
    // A fused jutsu can't chain into another fusion.
    this.lastCast = result.fusedFrom ? null : { jutsu, ts: now };
    this.lastElementUsed = result.jutsu.element;
    return result;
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

  private resetCombo(): void {
    this.signs.clear();
    this.lastCast = null;
  }

  /** Dev cheat: when on, HP stops at 1 so this player can't be knocked out. */
  setUndying(on: boolean): void {
    this.resources?.setMinHp(on ? 1 : 0);
  }

  /** Set the player on fire: `perSec` HP per second for `durationMs` (replaces a running burn). */
  ignite(perSec: number, durationMs: number, now = Date.now()): void {
    if (this.cheats.godMode) return;
    this.resources?.ignite(perSec, durationMs, now);
  }
}
