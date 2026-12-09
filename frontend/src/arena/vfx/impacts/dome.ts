// An expanding sphere of wind that fades out, with wind bits flung outward. Rasenshuriken.
import { easeOutCubic } from "../../tween";
import type { Impact } from "../motions/kit";
import { drawDome } from "../shapes/impacts";

const DURATION_MS = 450;
const RADIUS = 60;

export const dome: Impact = (kit, vfx, at) => {
  const g = drawDome(vfx, RADIUS * vfx.scale);
  g.position.set(at.x, at.y);
  kit.layer.addChild(g);
  void kit.tweens
    .add(
      DURATION_MS,
      (v) => {
        g.scale.set(0.3 + 0.7 * v);
        g.alpha = 1 - v;
      },
      easeOutCubic,
    )
    .then(() => g.destroy());

  kit.particles.emit({
    x: at.x,
    y: at.y,
    count: 18,
    color: [vfx.color, vfx.accent, 0xffffff],
    speed: [120, 240],
    life: [250, 420],
    size: [0.4, 0.9],
    shrink: true,
  });
};
