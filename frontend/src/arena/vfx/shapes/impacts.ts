// Drawn impact shapes for the bigger jutsus. Origin = the impact point (center). These only draw: the
// files in vfx/impacts/ animate them (scale, alpha, redraws) and add the particles.
import { Graphics } from "pixi.js";
import type { VfxDef } from "../registry";
import { SAND, SAND_SHADE } from "./shared";

/**
 * An expanding sphere of wind (Rasenshuriken). About 88 across at scale 1: a pale bubble, an inner glow,
 * wind streaks curving around it and a highlight. Animate `scale` up from ~0.3 while fading `alpha`.
 */
export function drawDome(vfx: VfxDef, radius = 44): Graphics {
  const g = new Graphics();
  g.circle(0, 0, radius).fill({ color: vfx.color, alpha: 0.22 }).stroke({ width: 3, color: vfx.accent, alpha: 0.9 });
  g.circle(0, 0, radius * 0.7).fill({ color: vfx.accent, alpha: 0.12 });
  for (let k = 0; k < 6; k++) {
    const start = (k / 6) * Math.PI * 2;
    arc(g, radius * (0.5 + 0.13 * (k % 3)), start, start + 0.9).stroke({
      width: 2,
      color: vfx.accent,
      alpha: 0.8,
      cap: "round",
    });
  }
  arc(g, radius * 0.82, -2.6, -1.7).stroke({ width: 4, color: 0xffffff, alpha: 0.5, cap: "round" });
  return g;
}

/**
 * A ring of sand clumps closing in (Sabaku Sōsō's squeeze). About 100 across at scale 1. Animate `scale`
 * from 1 down to ~0.3 (the squeeze), then hide it and burst sand particles outward.
 */
export function drawImplode(radius = 46, color = SAND, shade = SAND_SHADE): Graphics {
  const g = new Graphics();
  g.circle(0, 0, radius).stroke({ width: 10, color, alpha: 0.85 });
  g.circle(0, 0, radius - 4).stroke({ width: 2, color: shade, alpha: 0.8 });
  const clumps = 10;
  for (let i = 0; i < clumps; i++) {
    const angle = (i / clumps) * Math.PI * 2;
    const r = radius + (i % 2 ? 4 : -3);
    const size = 6 + (i % 3);
    g.circle(Math.cos(angle) * r, Math.sin(angle) * r, size).fill(color);
    // Streaks pointing inward, so it reads as squeezing.
    const inner = radius - 16;
    const outer = radius + 14;
    const a = angle + Math.PI / clumps;
    g.moveTo(Math.cos(a) * outer, Math.sin(a) * outer)
      .lineTo(Math.cos(a) * inner, Math.sin(a) * inner)
      .stroke({ width: 2, color: shade, alpha: 0.7, cap: "round" });
  }
  return g;
}

/**
 * A burst of ice (Ice Storm). About 70 across at scale 1: six crystal spikes like a snowflake, a frosty
 * ring and a bright center. Pop it in (`scale` 0.5 → 1 quickly), hold briefly, then fade.
 */
export function drawFrost(vfx: VfxDef, radius = 34): Graphics {
  const g = new Graphics();
  g.circle(0, 0, radius * 1.05).stroke({ width: 2, color: vfx.accent, alpha: 0.35 });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const length = radius * (i % 2 ? 0.75 : 1);
    const along = (d: number, side: number): [number, number] => [
      Math.cos(angle) * d - Math.sin(angle) * side,
      Math.sin(angle) * d + Math.cos(angle) * side,
    ];
    g.poly([...along(0, -4), ...along(length, 0), ...along(0, 4)]).fill({ color: vfx.color, alpha: 0.9 });
    g.poly([...along(0, -4), ...along(length, 0), ...along(0, 0)]).fill({ color: vfx.accent, alpha: 0.55 });
    // Little side ticks halfway out, like a snowflake.
    const [mx, my] = along(length * 0.55, 0);
    for (const side of [-1, 1]) {
      const [tx, ty] = along(length * 0.75, side * 7);
      g.moveTo(mx, my).lineTo(tx, ty).stroke({ width: 1.5, color: vfx.accent, alpha: 0.9, cap: "round" });
    }
  }
  g.poly(hexagon(7)).fill({ color: 0xffffff, alpha: 0.85 });
  return g;
}

/**
 * A puff of steam (Fizzle: fire and water cancel out). About 60 wide, always gray-white. Grow it slowly
 * while drifting up (`y` decreasing) and fading.
 */
export function drawSteam(): Graphics {
  const g = new Graphics();
  const puffs = [
    [-18, 4, 14],
    [18, 2, 14],
    [0, 10, 12],
    [0, -6, 18],
    [-9, -20, 12],
    [10, -22, 11],
  ] as const;
  // Solid puffs with the whole shape faded, so overlaps don't stack into darker blotches.
  for (const [x, y, r] of puffs) g.circle(x, y + 3, r).fill(0xc4c8d0); // shade
  for (const [x, y, r] of puffs) g.circle(x, y, r).fill(0xeeeef2);
  g.alpha = 0.8;
  return g;
}

/**
 * Crackling lightning arcs around the impact point (Chidori, Raikiri, Shock Wave). Random every call, so
 * redraw it into the same Graphics a few times a second to make it crackle (like the bolt):
 * `drawArcs(vfx, 30, arcs)`.
 */
export function drawArcs(vfx: VfxDef, radius = 30, g = new Graphics(), count = 5): Graphics {
  g.clear();
  for (let i = 0; i < count; i++) {
    const start = Math.random() * Math.PI * 2;
    const end = start + 0.6 + Math.random() * 0.8;
    const points: number[] = [];
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
      const angle = start + ((end - start) * s) / steps;
      const r = radius * (0.7 + Math.random() * 0.5);
      points.push(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    g.poly(points, false).stroke({ width: 5, color: vfx.color, alpha: 0.35, join: "round" });
    g.poly(points, false).stroke({ width: 1.5, color: vfx.accent, join: "round" });
  }
  return g;
}

/** Start a new sub-path on a circle of radius `r` and draw the arc (so it doesn't connect to the last one). */
function arc(g: Graphics, r: number, from: number, to: number): Graphics {
  return g.moveTo(Math.cos(from) * r, Math.sin(from) * r).arc(0, 0, r, from, to);
}

function hexagon(r: number): number[] {
  const points: number[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    points.push(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  return points;
}
