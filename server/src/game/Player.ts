import { CHARACTER_BY_ID, type Character, type PlayerSnapshot, type Sign } from "@naruto/shared";
import { checkCast, resolveFusion, type PreviousCast } from "./castJutsu";
import { Cooldowns } from "./Cooldowns";
import { Resources } from "./Resources";
import { SignBuffer } from "./SignBuffer";
import type { CastResult, Result } from "./types";

/**
 * Authoritative state of one player: their character plus resources, signs and cooldowns.
 * Lives in memory on the server instance hosting the player.
 */
export class Player {
  private character: Character | null = null;
  private resources: Resources | null = null;
  private readonly signs = new SignBuffer();
  private readonly cooldowns = new Cooldowns();
  private lastCast: PreviousCast | null = null;

  constructor(readonly id: string) {}

  get characterId(): string | null {
    return this.character?.id ?? null;
  }

  get hasCharacter(): boolean {
    return this.character !== null;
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
    };
  }

  /** Picking a character resets HP, chakra, cooldowns and the sign buffer. */
  selectCharacter(characterId: string, now = Date.now()): Result {
    const character = CHARACTER_BY_ID.get(characterId);
    if (!character) return { ok: false, reason: "unknown character" };
    this.character = character;
    this.resources = new Resources(character, now);
    this.cooldowns.clear();
    this.resetCombo();
    return { ok: true };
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

    const check = checkCast(jutsuId, {
      character,
      signs: this.signs.signs,
      isOnCooldown: (id) => this.cooldowns.isOnCooldown(id, now),
      chakra: resources.chakra,
    });
    if (!check.ok) return check;

    const { jutsu } = check;
    resources.spendChakra(jutsu.chakraCost);
    this.cooldowns.start(jutsu.id, jutsu.cooldownMs, now);
    this.signs.clear();

    const result = resolveFusion(this.lastCast, jutsu, now);
    // A fused jutsu can't chain into another fusion.
    this.lastCast = result.fusedFrom ? null : { jutsu, ts: now };
    return result;
  }

  /** Returns false if the hit didn't land (no character, non-positive damage, or already knocked out). */
  takeDamage(amount: number, now = Date.now()): boolean {
    if (!this.resources) return false;
    const hit = this.resources.takeDamage(amount, now);
    if (hit.knockedOut) this.resetCombo();
    return hit.landed;
  }

  private resetCombo(): void {
    this.signs.clear();
    this.lastCast = null;
  }
}
