// Clone, Shadow Clone: a ghost copy of the caster appears and fades. No hit.
import type { Motion } from "./kit";

export const clone: Motion = {
  run: (kit, _vfx, caster) => caster.ghost(kit.layer),
};
