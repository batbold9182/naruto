// Things that stretch from the caster to the target: a jet of burning oil, a lock of hair. Origin = the caster's
// end, reaching (length, drop). They only draw: redraw them every frame into the same Graphics to animate.
import type { Graphics } from "pixi.js";
import type { VfxDef } from "../registry";

const STEPS = 16;

/**
 * A jet of flame, narrow at the mouth and wide at the front, from `from` to `to` (0–1 of the way).
 * `phase` makes its edges ripple.
 */
export function drawJet(
  g: Graphics,
  vfx: VfxDef,
  jet: { length: number; drop: number; from: number; to: number; phase: number },
): void {
  g.clear();
  if (jet.to <= jet.from) return;
  const layers = [
    { width: 1, color: vfx.color, alpha: 0.5 },
    { width: 0.72, color: vfx.color, alpha: 0.95 },
    { width: 0.4, color: vfx.accent, alpha: 0.95 },
  ];
  for (const { width, color, alpha } of layers) {
    const top: number[] = [];
    const bottom: number[] = [];
    for (let i = 0; i <= STEPS; i++) {
      const along = 1 - (1 - i / STEPS) ** 2; // more points near the front, so it looks round
      const t = jet.from + (jet.to - jet.from) * along;
      const nose = Math.sqrt(1 - along ** 10);
      const half = (4 + 30 * t) * width * nose;
      const ripple = Math.sin(t * 16 - jet.phase * 30) * 5 * t;
      const x = t * jet.length;
      const y = t * jet.drop;
      top.push(x, y - half - ripple);
      bottom.unshift(x, y + half - ripple * 0.6);
    }
    g.poly([...top, ...bottom]).fill({ color, alpha });
  }
}

/** Thick wavy locks of hair, reaching `reach` (0–1) of the way. */
export function drawHair(
  g: Graphics,
  vfx: VfxDef,
  hair: { length: number; drop: number; reach: number; phase: number },
): void {
  g.clear();
  if (hair.reach <= 0) return;
  for (let lock = -3; lock <= 3; lock++) {
    const points: number[] = [];
    for (let i = 0; i <= STEPS; i++) {
      const t = (i / STEPS) * hair.reach;
      const wave = Math.sin(t * 9 - hair.phase * 8 + lock) * 9 * t * (1 - t * 0.4);
      const spread = lock * (5 + 5 * Math.sin(t * Math.PI));
      points.push(t * hair.length, t * hair.drop + spread + wave);
    }
    g.poly(points, false).stroke({ width: 11, color: 0x55555f, cap: "round", join: "round" });
    g.poly(points, false).stroke({ width: 8, color: lock % 2 ? vfx.accent : vfx.color, cap: "round", join: "round" });
  }
}
