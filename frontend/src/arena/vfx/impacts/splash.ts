// A ring and droplets thrown upward that fall back down. Water's default.
import type { Impact } from "../motions/kit";

export const splash: Impact = (kit, vfx, at) => {
  kit.ring(at, vfx.accent, 26 * vfx.scale, 320);
  kit.particles.emit({
    x: at.x,
    y: at.y,
    count: 20,
    color: [vfx.color, vfx.accent, 0xffffff],
    speed: [100, 220],
    angle: [-Math.PI, 0],
    life: [400, 620],
    size: [0.5, 1.1],
    gravity: 520,
  });
};
