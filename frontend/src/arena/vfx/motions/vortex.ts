// Firestorm: a fire vortex grows out of the ground at the caster's hand and travels to the target.
import { stopShortX } from "../geometry";
import { drawVortex } from "../shapes/ground";
import type { Motion } from "./kit";

export const vortex: Motion = {
  contactMs: (vfx) => vfx.travelMs,
  async run(kit, vfx, caster, target) {
    const start = caster.handPoint().x;
    const finish = stopShortX(start, target.x, caster.facing);
    const shape = drawVortex(vfx);
    void caster.attack();
    kit.placeOnGround(shape, start, target, caster.facing);
    shape.scale.y = 0; // grows in during the travel

    await kit.tweens.add(vfx.travelMs, (v) => {
      shape.x = start + (finish - start) * v;
      shape.scale.y = v;
      drawVortex(vfx, 3 * v, shape); // spin: redraw the swirl bands further along
    });

    kit.fadeAway(shape);
  },
};
