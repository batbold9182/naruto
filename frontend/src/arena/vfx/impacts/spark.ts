// A small light ring and a few sparks. Default for jutsus with no element (kunai, shuriken).
import type { Impact } from "../motions/kit";

export const spark: Impact = (kit, vfx, at) => {
  kit.ring(at, 0xfce3a8, 22 * vfx.scale, 300);
  kit.particles.emit({
    x: at.x,
    y: at.y,
    count: 8,
    color: [vfx.color, 0xffffff],
    speed: [60, 140],
    life: [180, 300],
    size: [0.4, 0.8],
  });
};
