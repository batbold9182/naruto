import type { Jutsu } from "@naruto/shared";

export type Result = { ok: true } | { ok: false; reason: string };

export type CastSuccess = { ok: true; jutsu: Jutsu; fusedFrom?: [string, string] };
export type CastResult = CastSuccess | { ok: false; reason: string };
