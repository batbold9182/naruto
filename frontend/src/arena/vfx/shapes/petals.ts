// Cherry blossom petals (Sakura).
import { Graphics } from "pixi.js";
import type { Point } from "../context";
import type { MotionKit } from "../motions/kit";

const PETAL_COLORS = [0xffb7d5, 0xff8fbf, 0xffd9e8] as const;

/** One petal, about 12 long, with a notch at the tip. Origin = center. */
export function drawPetal(color: number): Graphics {
  return new Graphics()
    .moveTo(-6, 0)
    .bezierCurveTo(-3, -6, 4, -6, 6, -2)
    .lineTo(4, 0)
    .lineTo(6, 2)
    .bezierCurveTo(4, 6, -3, 6, -6, 0)
    .fill(color);
}

/** Petals fly up from `at` and flutter down again. Runs on its own. */
export function scatterPetals(
  kit: MotionKit,
  at: Point,
  { count, spread, rise, ms }: { count: number; spread: number; rise: number; ms: number },
): void {
  for (let i = 0; i < (kit.calm ? count / 3 : count); i++) {
    const petal = drawPetal(PETAL_COLORS[i % PETAL_COLORS.length]!);
    const size = 0.6 + Math.random() * 0.6;
    const toX = (Math.random() * 2 - 1) * spread;
    const height = rise * (0.5 + Math.random() * 0.5);
    const turn = Math.random() * Math.PI * 2;
    kit.layer.addChild(petal);
    void kit.tweens
      .add(ms * (0.7 + Math.random() * 0.3), (v) => {
        const up = Math.sin(Math.min(1, v * 1.25) * Math.PI) * height; // quickly up, slowly down
        petal.position.set(at.x + toX * Math.sqrt(v) + Math.sin(v * 9 + turn) * 5, at.y - up);
        petal.rotation = turn + v * 5;
        petal.scale.set(size, size * Math.cos(v * 12 + turn)); // tumbling
        petal.alpha = Math.min(1, (1 - v) * 3);
      })
      .then(() => petal.destroy());
  }
}
