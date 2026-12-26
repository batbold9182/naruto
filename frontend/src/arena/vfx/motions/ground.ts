// Gaara's sand, Kakashi's ninja dogs: something erupts from the ground under the target. Resolves at the peak, so
// the hit lands right then; the shape sinks away afterwards on its own.
import type { EmitOptions } from "../../pixi/Particles";
import { easeOutCubic } from "../../tween";
import { drawEruption } from "../shapes/ground";
import { SAND, SAND_SHADE } from "../shapes/shared";
import type { Motion } from "./kit";

const RISE_MS = 200;

export const ground: Motion = {
  contactMs: () => RISE_MS,
  async run(kit, vfx, caster, target) {
    void caster.attack();
    const eruption = drawEruption(vfx.eruption);
    const x = target.x;
    kit.placeOnGround(eruption, x, target);
    eruption.scale.y = 0;
    const debris: EmitOptions =
      vfx.eruption === "sand"
        ? {
            x,
            y: target.groundY,
            count: 14,
            color: [SAND, SAND_SHADE],
            speed: [40, 120],
            angle: [-2.6, -0.5],
            life: [300, 600],
            size: [0.8, 1.6],
            gravity: 300,
          }
        : {
            x,
            y: target.groundY,
            count: 14,
            color: [vfx.color, vfx.accent],
            speed: [60, 140],
            angle: [-2.6, -0.5],
            life: [300, 600],
            size: [0.5, 1],
            gravity: 400,
          };
    kit.particles.emit(debris);

    // Rise out of the ground; returning after this is the moment of the hit.
    await kit.tweens.add(RISE_MS, (v) => (eruption.scale.y = v), easeOutCubic);

    // Sink away without making `play` wait.
    kit.fadeAway(eruption, { ms: 300, shrink: true });
  },
};
