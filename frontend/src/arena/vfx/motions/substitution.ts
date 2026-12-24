// Substitution: a smoke puff, a log falls where the caster stood, and the caster blinks. No hit.
import { easeInQuad, linear } from "../../tween";
import { drawLog } from "../shapes/ground";
import type { Motion } from "./kit";

export const substitution: Motion = {
  async run(kit, _vfx, caster) {
    const c = caster.center();
    kit.particles.emit({
      x: c.x,
      y: c.y,
      count: 24,
      color: [0xd9d4cc, 0xb9b2a8, 0xf2ebe3],
      speed: [20, 70],
      life: [500, 900],
      size: [1.8, 3],
      gravity: -30,
    });
    void caster.blink();
    const log = drawLog();
    log.position.set(caster.x + caster.facing * 6, caster.groundY - 40);
    kit.layer.addChild(log);
    await kit.tweens.add(
      900,
      (v) => {
        log.y = caster.groundY - 40 + 40 * easeInQuad(Math.min(1, v * 2));
        log.rotation = caster.facing * 0.4 * v;
        log.alpha = v < 0.6 ? 1 : 1 - (v - 0.6) / 0.4;
      },
      linear,
    );
    log.destroy();
  },
};
