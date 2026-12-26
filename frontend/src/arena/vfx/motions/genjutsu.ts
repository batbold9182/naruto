// Tsukuyomi: no projectile. Itachi's eyes flash, the world turns dark and a red moon rises behind the target.
import { Graphics } from "pixi.js";
import { easeOutCubic } from "../../tween";
import { drawMoon } from "../shapes/moon";
import type { Motion } from "./kit";

const NIGHT = 0x12000a;
const NIGHT_ALPHA = 0.82;
/** Bigger than the scene, so a screen shake never shows its edge. */
const NIGHT_SIZE = 2000;
const HOLD_MS = 420;
const FADE_MS = 320;
/** The moon's middle is this far above the target's. */
const MOON_LIFT = 38;

export const genjutsu: Motion = {
  /** The warning: his eyes glow red, brighter and brighter. */
  async charge(kit, vfx, caster, ms) {
    caster.brace();
    const glow = new Graphics()
      .circle(0, 0, 15)
      .fill({ color: vfx.color, alpha: 0.3 })
      .circle(0, 0, 8)
      .fill({ color: vfx.color, alpha: 0.6 })
      .poly([-26, 0, 0, -1.8, 26, 0, 0, 1.8])
      .fill({ color: 0xff6a7a, alpha: 0.95 });
    kit.layer.addChild(glow);
    await kit.tweens.add(ms, (v) => {
      const { x, y } = caster.facePoint();
      glow.position.set(x, y);
      glow.scale.set(0.3 + 0.9 * v);
      glow.alpha = 0.4 + 0.6 * v;
    });
    glow.destroy();
  },
  contactMs: (vfx) => vfx.travelMs,
  async run(kit, vfx, caster, target) {
    const { x, y } = target.center();
    const night = new Graphics().rect(-NIGHT_SIZE / 2, -NIGHT_SIZE / 2, NIGHT_SIZE, NIGHT_SIZE).fill(NIGHT);
    const moon = drawMoon(vfx.color, vfx.accent);
    kit.behind.addChild(night, moon);

    await kit.tweens.add(
      vfx.travelMs,
      (v) => {
        night.alpha = NIGHT_ALPHA * v;
        moon.alpha = v;
        moon.position.set(x, y - MOON_LIFT * v);
        moon.scale.set(0.4 + 0.6 * v);
        moon.rotation = v * 1.2;
      },
      easeOutCubic,
    );
    void kit
      .wait(HOLD_MS)
      .then(() => {
        caster.relax();
        return kit.tweens.add(FADE_MS, (v) => {
          night.alpha = NIGHT_ALPHA * (1 - v);
          moon.alpha = 1 - v;
        });
      })
      .then(() => {
        night.destroy();
        moon.destroy();
      });
  },
};
