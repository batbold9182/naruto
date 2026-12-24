// Ōka Shōten: cracks run along the ground from the caster's hand to the target.
import { stopShortX } from "../geometry";
import { drawCracks } from "../shapes/ground";
import type { Motion } from "./kit";

export const shockwave: Motion = {
  contactMs: (vfx) => vfx.travelMs,
  async run(kit, vfx, caster, target) {
    const start = caster.handPoint().x;
    const length = Math.abs(stopShortX(start, target.x, caster.facing) - start);
    const cracks = drawCracks(vfx, 0);
    void caster.attack();
    kit.placeOnGround(cracks, start, target, caster.facing);

    await kit.tweens.add(vfx.travelMs, (v) => {
      drawCracks(vfx, length * v, cracks); // same Graphics every frame
    });

    kit.fadeAway(cracks);
  },
};
