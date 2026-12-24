// The default attack: a wind-up lunge, then one shape (or fx PNG) flies from the caster's hand to the target.
import { WINDUP_MS, type Motion } from "./kit";

export const projectile: Motion = {
  contactMs: (vfx) => WINDUP_MS + vfx.travelMs,
  async run(kit, vfx, caster, target) {
    await kit.windUp(caster);
    await kit.flyTo(vfx, caster.facing, caster.handPoint(), target.center());
  },
};
