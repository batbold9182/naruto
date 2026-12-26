// Rocks burst out of the ground under the target with a cloud of cherry petals. Ōka Shōten.
import type { Impact } from "../motions/kit";
import { scatterPetals } from "../shapes/petals";

/** The hit point is the target's middle; the ground is this far below it. */
const TO_GROUND = 55;

export const blossom: Impact = (kit, vfx, at) => {
  const ground = { x: at.x, y: at.y + TO_GROUND };
  kit.ring(at, vfx.color, 44, 380);
  kit.particles.emit({
    ...ground,
    count: 22,
    color: [0xa0784a, 0x6b4a2a, 0x8a7560],
    speed: [140, 300],
    angle: [-Math.PI * 0.8, -Math.PI * 0.2],
    life: [400, 700],
    size: [1, 2.2],
    gravity: 600,
  });
  scatterPetals(kit, ground, { count: 22, spread: 75, rise: 130, ms: 1100 });
};
