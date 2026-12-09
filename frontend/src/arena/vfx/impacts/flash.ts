// A screen flash, a ring and fast sparks. Lightning's default.
import type { Impact } from "../motions/kit";

export const flash: Impact = (kit, vfx, at) => {
  kit.flash(vfx.accent);
  kit.ring(at, vfx.color, 30 * vfx.scale, 260);
  kit.particles.emit({
    x: at.x,
    y: at.y,
    count: 14,
    color: [vfx.color, 0xffffff],
    speed: [120, 260],
    life: [150, 260],
    size: [0.4, 0.8],
  });
};
