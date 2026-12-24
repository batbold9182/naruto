// Rasengan, Chidori, Raikiri, Lee's moves: the jutsu forms in the caster's hand, they run at the target and
// resolve at contact, then run back home on their own.
import { easeInQuad, easeOutCubic } from "../../tween";
import { RUSH_GAP, stopShortX } from "../geometry";
import type { Motion } from "./kit";

/** The jutsu forms in the hand this long before the caster runs. */
const RUSH_CHARGE_MS = 160;
/** The run back home after contact. */
const RUSH_RETURN_MS = 380;

export const rush: Motion = {
  contactMs: (vfx) => RUSH_CHARGE_MS + vfx.travelMs,
  async run(kit, vfx, caster, target) {
    const release = caster.hold(kit.makeProjectile(vfx, caster.facing));
    const offset = stopShortX(caster.x, target.x, caster.facing, RUSH_GAP) - caster.x;
    await kit.wait(RUSH_CHARGE_MS); // let it form before running
    await caster.dash(offset, vfx.travelMs, easeInQuad, () => {
      const hand = caster.handPoint();
      kit.trail(vfx, hand.x, hand.y);
    });
    release(); // spent on contact; the impact burst takes its place
    void caster.dash(0, RUSH_RETURN_MS, easeOutCubic);
  },
};
