// Wind jutsus: three crescent blades fly at the target, staggered.
import { Graphics } from "pixi.js";
import { linear } from "../../tween";
import { WINDUP_MS, type Motion } from "./kit";

/** When each blade leaves the hand. */
const BLADE_DELAYS_MS = [0, 70, 140] as const;
const LAST_BLADE_MS = 140;

export const slash: Motion = {
  contactMs: (vfx) => WINDUP_MS + LAST_BLADE_MS + vfx.travelMs, // the last blade
  async run(kit, vfx, caster, target) {
    await kit.windUp(caster);
    const from = caster.handPoint();
    const to = target.center();
    const blades = BLADE_DELAYS_MS.map(async (delay, i) => {
      if (delay) await kit.wait(delay);
      const blade = new Graphics()
        .arc(0, 0, 28, -1.1, 1.1)
        .stroke({ width: 5, color: vfx.accent, alpha: 0.9 })
        .arc(0, 0, 22, -0.9, 0.9)
        .stroke({ width: 3, color: vfx.color, alpha: 0.8 });
      blade.scale.set(vfx.scale * caster.facing, vfx.scale);
      const offsetY = (i - 1) * 14;
      blade.position.set(from.x, from.y + offsetY);
      kit.layer.addChild(blade);
      await kit.tweens.add(
        vfx.travelMs,
        (v) => {
          blade.x = from.x + (to.x - from.x) * v;
          blade.y = from.y + offsetY + (to.y - from.y) * v;
          blade.alpha = 1 - 0.3 * v;
        },
        linear,
      );
      blade.destroy();
    });
    await Promise.all(blades);
  },
};
