// Slow dust puffs plus a few rocks kicked up and falling back. Earth's default.
import type { Impact } from "../motions/kit";

const UP = -Math.PI / 2;

export const dust: Impact = (kit, vfx, at) => {
  kit.particles.emit({
    x: at.x,
    y: at.y,
    count: 16,
    color: [0x8a7560, 0x6b5a48, 0xa89a8c],
    speed: [40, 120],
    life: [400, 700],
    size: [1, 2],
    gravity: -20,
  });
  kit.particles.emit({
    x: at.x,
    y: at.y,
    count: 6,
    color: vfx.color,
    speed: [80, 160],
    angle: [UP - 1.2, UP + 1.2],
    life: [300, 500],
    size: [0.8, 1.2],
    gravity: 500,
  });
};
