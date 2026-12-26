// Tsukuyomi's blood-red moon, with the Sharingan's three commas.
import { Graphics } from "pixi.js";

export const MOON_RADIUS = 72;

export function drawMoon(color: number, shade: number): Graphics {
  const g = new Graphics();
  g.circle(0, 0, MOON_RADIUS * 1.3).fill({ color, alpha: 0.16 });
  g.circle(0, 0, MOON_RADIUS * 1.13).fill({ color, alpha: 0.25 });
  g.circle(0, 0, MOON_RADIUS).fill(color);
  const orbit = MOON_RADIUS * 0.6;
  g.circle(0, 0, orbit).stroke({ width: 2, color: shade, alpha: 0.7 });
  g.circle(0, 0, 9).fill(shade);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
    g.circle(Math.cos(a) * orbit, Math.sin(a) * orbit, 9).fill(shade);
    // The comma's tail, thinning out along the orbit.
    for (let t = 1; t <= 7; t++) {
      const tail = a + t * 0.09;
      const r = orbit + t * 1.1;
      g.circle(Math.cos(tail) * r, Math.sin(tail) * r, 8 - t).fill(shade);
    }
  }
  return g;
}
