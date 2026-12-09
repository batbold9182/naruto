// A puff of steam that grows slowly, drifts up and fades. Fizzle (fire and water cancel out).
import { easeOutCubic } from "../../tween";
import type { Impact } from "../motions/kit";
import { drawSteam } from "../shapes/impacts";

const DURATION_MS = 700;
const DRIFT_UP = 30;

export const steam: Impact = (kit, vfx, at) => {
  const g = drawSteam();
  const start = g.alpha; // drawSteam fades the whole shape a little
  g.position.set(at.x, at.y);
  kit.layer.addChild(g);
  void kit.tweens
    .add(
      DURATION_MS,
      (v) => {
        g.scale.set((0.6 + 0.6 * v) * vfx.scale);
        g.y = at.y - DRIFT_UP * v;
        g.alpha = start * (1 - v);
      },
      easeOutCubic,
    )
    .then(() => g.destroy());
};
