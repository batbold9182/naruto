// Shock Wave, Mud Flow: a wave rises at the caster's hand, rolls to the target and collapses.
import { stopShortX } from "../geometry";
import { drawWave } from "../shapes/ground";
import type { Motion } from "./kit";

/** The wave grows this long before it rolls. */
const RISE_MS = 120;

export const wave: Motion = {
  contactMs: (vfx) => RISE_MS + vfx.travelMs,
  async run(kit, vfx, caster, target) {
    const start = caster.handPoint().x;
    const finish = stopShortX(start, target.x, caster.facing);
    const shape = drawWave(vfx);
    void caster.attack();
    kit.placeOnGround(shape, start, target, caster.facing);
    shape.scale.y = 0;

    await kit.tweens.add(RISE_MS, (v) => {
      shape.scale.y = v;
    });

    await kit.tweens.add(vfx.travelMs, (v) => {
      shape.x = start + (finish - start) * v;
    });

    kit.fadeAway(shape, { shrink: true });
  },
};
