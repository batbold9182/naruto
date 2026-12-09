// Six short lines shooting outward from the hit, like cuts in the air. Wind's default.
import { Graphics } from "pixi.js";
import { linear } from "../../tween";
import type { Impact } from "../motions/kit";

const LINES = 6;
const DURATION_MS = 260;

export const streaks: Impact = (kit, vfx, at) => {
  const lines = new Graphics();
  lines.position.set(at.x, at.y);
  kit.layer.addChild(lines);
  const angles = Array.from({ length: LINES }, (_, i) => (i / LINES) * Math.PI * 2 + Math.random() * 0.4);
  void kit.tweens
    .add(
      DURATION_MS,
      (v) => {
        lines.clear();
        for (const a of angles) {
          const r1 = 10 + 30 * v;
          const r2 = r1 + 18 * (1 - v);
          lines.moveTo(Math.cos(a) * r1, Math.sin(a) * r1).lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        }
        lines.stroke({ width: 3, color: vfx.accent, alpha: 1 - v });
      },
      linear,
    )
    .then(() => lines.destroy());
};
