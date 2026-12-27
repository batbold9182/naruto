// Drawn projectiles (used when there is no fx PNG). Origin = center, pointing right.
import { Graphics } from "pixi.js";
import type { VfxDef } from "../registry";
import { SAND, SAND_SHADE } from "./shared";

/** Glowing chakra: a soft outer ball with a bright core (in the hand while an attack charges). */
export function drawGlow(color: number, accent: number, scale: number): Graphics {
  return new Graphics()
    .circle(0, 0, 15 * scale)
    .fill({ color, alpha: 0.45 })
    .circle(0, 0, 7 * scale)
    .fill({ color: accent, alpha: 0.9 });
}

export function drawShape(vfx: VfxDef, facing: 1 | -1): Graphics {
  const g = new Graphics();
  const { color, accent } = vfx;
  switch (vfx.shape) {
    case "kunai":
      g.poly([0, -4, 26, -2, 34, 0, 26, 2, 0, 4]).fill(0xc9d4dd);
      g.rect(-10, -2, 12, 4).fill(0x3a2a22);
      break;
    case "shuriken":
      g.poly([0, -12, 4, -4, 12, 0, 4, 4, 0, 12, -4, 4, -12, 0, -4, -4]).fill(0xc9d4dd);
      g.circle(0, 0, 2.5).fill(0x2b1e2f);
      break;
    case "fireball":
      g.poly([-30, 0, -6, -13, -6, 13]).fill({ color, alpha: 0.55 }); // flame tail
      g.circle(0, 0, 17).fill({ color, alpha: 0.45 });
      g.circle(0, 0, 12).fill(color);
      g.circle(2, -1, 6).fill(accent);
      break;
    case "waterball":
      g.circle(0, 0, 15).fill({ color, alpha: 0.4 });
      g.circle(0, 0, 10).fill(color);
      g.circle(-3, -4, 3.5).fill({ color: 0xffffff, alpha: 0.8 });
      break;
    case "rock":
      g.poly([-12, -8, -2, -13, 10, -9, 13, 2, 6, 12, -6, 11, -13, 3]).fill(color);
      g.moveTo(-6, -4).lineTo(2, 2).lineTo(0, 8).stroke({ width: 2, color: accent });
      break;
    case "orb":
      g.circle(0, 0, 14).fill({ color, alpha: 0.5 });
      g.circle(0, 0, 8).fill(color);
      g.circle(-2, -2, 3.5).fill({ color: 0xffffff, alpha: 0.7 });
      break;
    case "spiral":
      // About 34 across. Looks best with `spin: true`, so the arms turn while it flies or is held.
      g.circle(0, 0, 17).fill({ color, alpha: 0.3 });
      spiralCore(g, 12, color, accent);
      break;
    case "windShuriken": {
      // About 80 across: four curved blades around a spiral core. Use with `spin: true`.
      const blade = [6, -4, 20, -11, 40, -7, 29, -1, 14, 3, 6, 4];
      for (let k = 0; k < 4; k++) {
        g.poly(rotatePoints(blade, (k * Math.PI) / 2))
          .fill({ color, alpha: 0.55 })
          .stroke({ width: 1.5, color: accent, alpha: 0.9 });
      }
      g.circle(0, 0, 31).stroke({ width: 2, color: accent, alpha: 0.25 });
      spiralCore(g, 10, color, accent);
      break;
    }
    case "shard":
      // About 50 long: a crystal with a lit top facet and a smaller splinter behind it.
      g.poly([-27, -1, -19, -3, -15, 0, -19, 3]).fill({ color, alpha: 0.5 });
      g.poly([-16, 0, -8, -6, 14, -3, 24, 0, 14, 3, -8, 6]).fill({ color, alpha: 0.9 });
      g.poly([-16, 0, -8, -6, 14, -3, 24, 0]).fill({ color: accent, alpha: 0.55 });
      g.moveTo(-12, 0).lineTo(22, 0).stroke({ width: 1, color: 0xffffff, alpha: 0.8 });
      break;
    case "sandHand":
      // About 60 long: a stream of sand ending in an open hand reaching forward. Always sand-colored.
      g.moveTo(-34, -5)
        .bezierCurveTo(-24, -9, -14, -8, -6, -8)
        .lineTo(-6, 8)
        .bezierCurveTo(-14, 8, -24, 9, -34, 5)
        .closePath()
        .fill(SAND_SHADE);
      g.poly([-2, -10, 6, -19, 11, -17, 6, -7]).fill(SAND); // thumb
      for (const [y, length] of [
        [-8, 15],
        [-2.5, 18],
        [3, 17],
        [8.5, 13],
      ] as const) {
        g.roundRect(6, y - 2.5, length, 5, 2.5).fill(SAND);
      }
      g.ellipse(2, 0, 11, 12).fill(SAND); // palm
      g.moveTo(8, -7).lineTo(8, 9).stroke({ width: 1.2, color: SAND_SHADE, alpha: 0.8 });
      for (const [x, y, r] of [
        [-40, -6, 1.6],
        [-44, 3, 1.3],
        [-30, 9, 1.4],
        [26, -12, 1.2],
      ] as const) {
        g.circle(x, y, r).fill({ color: SAND, alpha: 0.85 });
      }
      break;
  }
  g.scale.set(vfx.scale * facing, vfx.scale);
  return g;
}

/** A glowing sphere with three swirling arms and a white center (Rasengan, Rasenshuriken's core). */
function spiralCore(g: Graphics, radius: number, color: number, accent: number): void {
  g.circle(0, 0, radius).fill({ color, alpha: 0.85 });
  for (let k = 0; k < 3; k++) {
    const start = (k * 2 * Math.PI) / 3;
    const arm: number[] = [];
    for (let t = 0; t <= 10; t++) {
      const angle = start + (t / 10) * Math.PI * 1.3;
      const r = radius * (0.2 + 0.75 * (t / 10));
      arm.push(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    g.poly(arm, false).stroke({ width: 2, color: accent, alpha: 0.9, cap: "round" });
  }
  g.circle(0, 0, radius * 0.3).fill({ color: 0xffffff, alpha: 0.9 });
}

/** Rotate a flat [x, y, …] point list around the origin. */
function rotatePoints(points: readonly number[], angle: number): number[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const out: number[] = [];
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i]!;
    const y = points[i + 1]!;
    out.push(x * cos - y * sin, x * sin + y * cos);
  }
  return out;
}
