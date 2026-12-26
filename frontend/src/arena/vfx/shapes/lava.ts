// Lava Burst: a glowing pool in the ground and burning rocks breaking out of it. Origin = bottom center.
import { Graphics } from "pixi.js";
import type { VfxDef } from "../registry";

const ROCK = 0x4a3530;
const ROCK_SHADE = 0x2c1d1b;
const OUTLINE = 0x1a100e;

/** Molten ground, about 130 wide at scale 1, with cracks running outward. Grow it from scale 0. */
export function drawLavaPool(vfx: VfxDef): Graphics {
  const g = new Graphics();
  g.ellipse(0, 0, 65, 13).fill({ color: vfx.color, alpha: 0.3 });
  for (const [x, y, bendX, bendY] of [
    [-78, 3, -56, -4],
    [-60, 12, -44, 5],
    [80, 2, 58, 7],
    [58, -9, 42, -3],
    [22, 15, 18, 8],
  ] as const) {
    const crack = [bendX * 0.5, bendY * 0.4, bendX, bendY, x, y];
    g.poly(crack, false).stroke({ width: 5, color: OUTLINE, cap: "round", join: "round" });
    g.poly(crack, false).stroke({ width: 2, color: vfx.color, cap: "round", join: "round" });
  }
  g.ellipse(0, 0, 46, 9).fill(vfx.color);
  g.ellipse(0, 0, 32, 5.5).fill(vfx.accent);
  return g;
}

/** One rock: its foot from `left` to `right`, its tip, and how far down the lava runs in its crack (0–1). */
type Rock = readonly [left: number, tipX: number, tipY: number, right: number, crack: number];

/** Tall ones behind the target, low ones in front, so the target stands in the middle. */
const ROCKS: Readonly<Record<"back" | "front", readonly Rock[]>> = {
  back: [
    [-62, -58, -62, -32, 0.8],
    [28, 60, -70, 64, 0.8],
    [-44, -34, -104, -4, 0.9],
    [2, 34, -96, 42, 0.9],
  ],
  front: [
    [-54, -50, -34, -24, 0.7],
    [22, 46, -40, 54, 0.7],
    [-20, -8, -20, 12, 0.6],
  ],
};

/** Burning rocks, up to 104 tall at scale 1. Scale `y` from 0 to 1 to make them burst out. */
export function drawLavaRocks(vfx: VfxDef, side: "back" | "front"): Graphics {
  const g = new Graphics();
  for (const [left, tipX, tipY, right, crackLength] of ROCKS[side]) {
    const at = (t: number, down: number): [number, number] => {
      const x = left + (right - left) * t;
      return [tipX + (x - tipX) * down, tipY * (1 - down)];
    };
    const chip = (right - left) * 0.12; // a broken-off tip instead of a needle
    const top: number[] = [tipX - chip, tipY + chip * 0.6, tipX + chip, tipY];
    g.poly([left, 0, ...at(0, 0.5).map((v, i) => (i ? v : v - 3)), ...top, ...at(1, 0.45), right, 0])
      .fill(ROCK)
      .stroke({ width: 2, color: OUTLINE, join: "round" });
    g.poly([tipX + chip, tipY, ...at(1, 0.45), right, 0, ...at(0.62, 1), ...at(0.6, 0.5)]).fill(ROCK_SHADE);

    // Lava in a zigzag crack: a wide glow, the lava, and a hot core.
    const crack = [0.18, 0.4, 0.62, 0.82, 1]
      .filter((down) => down >= 1 - crackLength)
      .flatMap((down, i) => at(i % 2 ? 0.36 : 0.6, down));
    g.poly(crack, false).stroke({ width: 8, color: vfx.color, alpha: 0.35, cap: "round", join: "round" });
    g.poly(crack, false).stroke({ width: 4, color: vfx.color, cap: "round", join: "round" });
    g.poly(crack, false).stroke({ width: 1.6, color: vfx.accent, cap: "round", join: "round" });
  }
  return g;
}
