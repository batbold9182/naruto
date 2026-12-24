import type { Jutsu } from "@naruto/shared";

export type Result = { ok: true } | { ok: false; reason: string };

export type CastSuccess = {
  ok: true;
  jutsu: Jutsu;
  fusedFrom?: [string, string];
  /** The caster dodged a hit before this attack: it does DODGE_BOOST damage. */
  boosted?: true;
  /** The jutsu's guard had no effect, because this stronger one (jutsu id) stays up. */
  guardKept?: string;
};
export type CastResult = CastSuccess | { ok: false; reason: string };
