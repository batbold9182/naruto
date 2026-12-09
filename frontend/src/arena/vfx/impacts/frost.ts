// A snowflake of ice that pops in, holds for a moment, then fades, with a few ice chips. Ice Storm.
import { easeOutCubic } from "../../tween";
import type { Impact } from "../motions/kit";
import { drawFrost } from "../shapes/impacts";

const POP_MS = 120;
const HOLD_MS = 200;
const FADE_MS = 260;
const RADIUS = 34;

export const frost: Impact = (kit, vfx, at) => {
  const g = drawFrost(vfx, RADIUS * vfx.scale);
  g.position.set(at.x, at.y);
  g.scale.set(0.5);
  kit.layer.addChild(g);
  void (async () => {
    await kit.tweens.add(POP_MS, (v) => g.scale.set(0.5 + 0.5 * v), easeOutCubic);
    await kit.wait(HOLD_MS);
    await kit.tweens.add(FADE_MS, (v) => (g.alpha = 1 - v));
    g.destroy();
  })();

  kit.particles.emit({
    x: at.x,
    y: at.y,
    count: 12,
    color: [vfx.accent, 0xffffff],
    speed: [60, 150],
    life: [300, 500],
    size: [0.4, 0.8],
    gravity: 200,
  });
};
