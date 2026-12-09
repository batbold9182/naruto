// Lightning arcs crackling around the hit, redrawn a few times so they flicker, plus a screen flash.
// Chidori, Raikiri, Shock Wave. With reduced motion they are drawn once and fade.
import type { Impact } from "../motions/kit";
import { drawArcs } from "../shapes/impacts";

const DURATION_MS = 320;
const CRACKLE_MS = 60;
const RADIUS = 30;

export const arcs: Impact = (kit, vfx, at) => {
  kit.flash(vfx.accent);
  const radius = RADIUS * vfx.scale;
  const g = drawArcs(vfx, radius);
  g.position.set(at.x, at.y);
  kit.layer.addChild(g);
  let lastDraw = 0;
  void kit.tweens
    .add(DURATION_MS, (v) => {
      const elapsed = v * DURATION_MS;
      if (!kit.calm && elapsed - lastDraw >= CRACKLE_MS) {
        drawArcs(vfx, radius, g);
        lastDraw = elapsed;
      }
      g.alpha = 1 - v * v; // stays bright, then drops off at the end
    })
    .then(() => g.destroy());

  kit.particles.emit({
    x: at.x,
    y: at.y,
    count: 10,
    color: [vfx.color, 0xffffff],
    speed: [120, 260],
    life: [120, 240],
    size: [0.4, 0.8],
  });
};
