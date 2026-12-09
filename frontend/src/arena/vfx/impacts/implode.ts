// A ring that squeezes in on the target, then bursts outward. Sabaku Sōsō (sand), Wild Lion's Mane (hair).
// With reduced motion it only squeezes and fades, without the burst.
import { easeInQuad } from "../../tween";
import type { Impact } from "../motions/kit";
import { SAND, SAND_SHADE } from "../shapes/shared";
import { drawImplode } from "../shapes/impacts";

const SQUEEZE_MS = 300;
const RADIUS = 46;

export const implode: Impact = (kit, vfx, at) => {
  const sand = vfx.eruption === "sand";
  const color = sand ? SAND : vfx.color;
  const shade = sand ? SAND_SHADE : vfx.accent;
  const g = drawImplode(RADIUS * vfx.scale, color, shade);
  g.position.set(at.x, at.y);
  kit.layer.addChild(g);
  void kit.tweens
    .add(
      SQUEEZE_MS,
      (v) => {
        g.scale.set(1 - 0.7 * v);
        if (kit.calm) g.alpha = 1 - v;
      },
      easeInQuad, // slow, then crushing
    )
    .then(() => {
      g.destroy();
      if (kit.calm) return;
      kit.shake(vfx.shake, 160);
      kit.particles.emit({
        x: at.x,
        y: at.y,
        count: 24,
        color: [color, shade],
        speed: [100, 240],
        life: [300, 520],
        size: [0.8, 1.6],
        gravity: 260,
        shrink: true,
      });
    });
};
