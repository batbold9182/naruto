// A ring in the jutsu's color and a spray of falling embers. Fire's default.
import type { Impact } from "../motions/kit";

export const burst: Impact = (kit, vfx, at) => {
  kit.ring(at, vfx.color, 34 * vfx.scale, 380);
  kit.particles.emit({
    x: at.x,
    y: at.y,
    count: 22,
    color: [vfx.color, vfx.accent],
    speed: [80, 200],
    life: [300, 520],
    size: [0.6, 1.4],
    gravity: 120,
    shrink: true,
  });
};
