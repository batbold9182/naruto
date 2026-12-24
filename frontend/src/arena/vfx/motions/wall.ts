// Water Wall, Earth Wall: a wall rises in front of the caster, holds for the guard's duration, then sinks.
// No hit.
import type { EmitOptions } from "../../pixi/Particles";
import { easeOutCubic } from "../../tween";
import { drawWall } from "../shapes/ground";
import type { Motion } from "./kit";

export const wall: Motion = {
  async run(kit, vfx, caster) {
    const kind = vfx.element === "earth" ? "earth" : "water";
    const shape = drawWall(vfx, kind);
    const x = caster.x + caster.facing * 58;
    kit.placeOnGround(shape, x, caster);
    shape.scale.y = 0;
    const debris: EmitOptions =
      kind === "earth"
        ? {
            x,
            y: caster.groundY,
            count: 14,
            color: [0x8a7560, 0x6b5a48],
            speed: [40, 120],
            angle: [-2.6, -0.5],
            life: [300, 600],
            size: [0.8, 1.6],
            gravity: 300,
          }
        : {
            x,
            y: caster.groundY,
            count: 14,
            color: [vfx.color, vfx.accent],
            speed: [60, 140],
            angle: [-2.6, -0.5],
            life: [300, 600],
            size: [0.5, 1],
            gravity: 400,
          };
    kit.particles.emit(debris);

    await kit.tweens.add(200, (v) => (shape.scale.y = v), easeOutCubic);
    await kit.wait(Math.max(vfx.holdMs - 500, 200));
    await kit.tweens.add(300, (v) => {
      shape.scale.y = 1 - v;
      shape.alpha = 1 - v;
    });
    shape.destroy();
  },
};
