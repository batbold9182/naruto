// Pure cast rules — no state, easy to test and reuse (dojo, duels, AI).
import {
  FUSION_WINDOW_MS,
  JUTSU_BY_ID,
  canUseJutsu,
  findFusion,
  type Character,
  type Jutsu,
  type Sign,
} from "@naruto/shared";
import type { CastSuccess } from "./types";

export interface CastContext {
  character: Character;
  /** The player's buffered signs, oldest first. */
  signs: readonly Sign[];
  isOnCooldown: (jutsuId: string) => boolean;
  chakra: number;
}

/** Checks, in order: known jutsu, allowed for character, signs match, off cooldown, enough chakra. */
export function checkCast(
  jutsuId: string,
  ctx: CastContext,
): { ok: true; jutsu: Jutsu } | { ok: false; reason: string } {
  const { character } = ctx;
  const jutsu = JUTSU_BY_ID.get(jutsuId);
  if (!jutsu || jutsu.signs.length === 0) return { ok: false, reason: "unknown jutsu" };

  if (!canUseJutsu(character, jutsu)) {
    return {
      ok: false,
      reason: jutsu.owner ? "signature jutsu of another character" : `${character.name} lacks ${jutsu.element} chakra`,
    };
  }

  const tail = ctx.signs.slice(-jutsu.signs.length);
  const matches = tail.length === jutsu.signs.length && tail.every((s, i) => s === jutsu.signs[i]);
  if (!matches) return { ok: false, reason: "signs do not match" };

  if (ctx.isOnCooldown(jutsu.id)) return { ok: false, reason: "on cooldown" };
  if (ctx.chakra < jutsu.chakraCost) return { ok: false, reason: "not enough chakra" };

  return { ok: true, jutsu };
}

export interface PreviousCast {
  jutsu: Jutsu;
  ts: number;
}

/** If `prev` was cast within the fusion window and the elements fuse, returns the fused jutsu. */
export function resolveFusion(prev: PreviousCast | null, jutsu: Jutsu, now: number): CastSuccess {
  if (prev && now - prev.ts <= FUSION_WINDOW_MS) {
    const fusion = findFusion(prev.jutsu.element, jutsu.element);
    const fused = fusion && JUTSU_BY_ID.get(fusion.result);
    if (fused) return { ok: true, jutsu: fused, fusedFrom: [prev.jutsu.id, jutsu.id] };
  }
  return { ok: true, jutsu };
}
