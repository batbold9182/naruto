// Defensive jutsus: just the cast gesture. The guard itself is drawn while it's up (../guards.ts). No hit.
import type { Motion } from "./kit";

export const guard: Motion = {
  run: (_kit, _vfx, caster) => caster.attack(),
};
