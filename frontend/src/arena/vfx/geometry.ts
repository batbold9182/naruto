// Pure maths for the motions: where things start, stop and land. No Pixi here, so it's easy to unit test
// (geometry.test.ts). The animation code lives in VfxPlayer.

import type { Point } from "./context";

// ---- rush (Rasengan, Chidori, Raikiri) and Lee's moves: how far the caster runs ----

/** Space left between the fighters when a rush connects, so they don't overlap. */

export const STOP_GAP = 30;
export const RUSH_GAP = 95;

export function stopShortX(startX: number, targetX: number, facing: 1 | -1, gap = STOP_GAP): number {
  const stopX = targetX - facing * gap;
  return (stopX - startX) * facing > 0 ? stopX : startX;
}

// ---- volley (Hōsenka): when each shot launches and where it lands ----

export const VOLLEY_COUNT = 5;
export const STAGGER_MS = 70;
export const SPREAD_Y = 12;

export interface VolleyShot {
  delayMs: number;
  to: Point;
}

export function volleyShots(count: number, target: Point): VolleyShot[] {
  const middle = (count - 1) / 2;
  const shots: VolleyShot[] = [];
  for (let i = 0; i < count; i++) {
    shots.push({
      delayMs: i * STAGGER_MS,
      to: {
        x: target.x,
        y: target.y + (i - middle) * SPREAD_Y,
      },
    });
  }
  return shots;
}
