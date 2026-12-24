// Defensive jutsus with a guard: a shield bubble around the caster for the guard's duration. No hit.
import { Graphics } from "pixi.js";
import type { Motion } from "./kit";

export const guard: Motion = {
  async run(kit, vfx, caster) {
    const c = caster.center();
    const bubble = new Graphics()
      .circle(0, 0, 62)
      .fill({ color: vfx.color, alpha: 0.22 })
      .stroke({ width: 3, color: vfx.color });
    bubble.position.set(c.x, c.y);
    kit.layer.addChild(bubble);
    const hold = Math.max(vfx.holdMs, 600);
    await kit.tweens.add(hold, (v) => {
      bubble.scale.set(Math.min(1, 0.8 + v * 4 * 0.2));
      bubble.alpha = v < 0.7 ? 0.9 : 0.9 * (1 - (v - 0.7) / 0.3);
    });
    bubble.destroy();
  },
};
