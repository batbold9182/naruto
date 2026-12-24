// Lightning jutsus: a zig-zag bolt that flickers between the caster and the target.
import { Graphics } from "pixi.js";
import { linear } from "../../tween";
import type { Point } from "../context";
import { WINDUP_MS, type Motion } from "./kit";

export const bolt: Motion = {
  contactMs: (vfx) => WINDUP_MS + vfx.travelMs,
  async run(kit, vfx, caster, target) {
    await kit.windUp(caster);
    const from = caster.handPoint();
    const to = target.center();
    const shape = new Graphics();
    kit.layer.addChild(shape);
    let lastRedraw = -1;
    await kit.tweens.add(
      vfx.travelMs,
      (v) => {
        const frame = Math.floor(v * 4); // redraw ~4 times = flicker
        if (frame === lastRedraw) return;
        lastRedraw = frame;
        const points = zigzag(from, to, 7, 16 * vfx.scale);
        shape.clear();
        shape.poly(points, false).stroke({ width: 9 * vfx.scale, color: vfx.color, alpha: 0.45 });
        shape.poly(points, false).stroke({ width: 3 * vfx.scale, color: vfx.accent });
      },
      linear,
    );
    shape.destroy();
  },
};

/** Points of a jagged line from `a` to `b` (flat [x, y, …] list). */
function zigzag(a: Point, b: Point, segments: number, jitter: number): number[] {
  const points = [a.x, a.y];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    points.push(
      a.x + (b.x - a.x) * t + (Math.random() - 0.5) * jitter,
      a.y + (b.y - a.y) * t + (Math.random() - 0.5) * jitter * 2,
    );
  }
  points.push(b.x, b.y);
  return points;
}
