// Ōka Shōten: Sakura leaps, slams her fist into the ground, and cracks run to the target.
import { easeInQuad } from "../../tween";
import { stopShortX } from "../geometry";
import { drawCracks } from "../shapes/ground";
import { scatterPetals } from "../shapes/petals";
import type { Motion } from "./kit";

const LEAP_MS = 240;
const LEAP_HEIGHT = 60;
const LEAP_FORWARD = 45;
/** Her fist hits the ground this far in front of her. */
const FIST_REACH = 26;
const HOP_BACK_MS = 260;
const HOP_BACK_HEIGHT = 18;

export const shockwave: Motion = {
  async charge(kit, vfx, caster, ms) {
    scatterPetals(kit, caster.center(), { count: 9, spread: 50, rise: 55, ms: ms * 2.2 });
    await kit.charge(vfx, caster, ms);
  },
  contactMs: (vfx) => LEAP_MS + vfx.travelMs,
  async run(kit, vfx, caster, target) {
    await caster.leap(caster.facing * LEAP_FORWARD, LEAP_HEIGHT, LEAP_MS);
    caster.brace();
    const fist = caster.center().x + caster.facing * FIST_REACH;
    kit.shake(vfx.shake / 2, 140);
    kit.ring({ x: fist, y: caster.groundY }, vfx.color, 40, 320);
    kit.particles.emit({
      x: fist,
      y: caster.groundY,
      count: 16,
      color: [0xa0784a, 0x8a7560, vfx.color],
      speed: [60, 170],
      angle: [-Math.PI, 0],
      life: [250, 480],
      size: [0.7, 1.5],
      gravity: 300,
    });

    const length = Math.abs(stopShortX(fist, target.x, caster.facing) - fist);
    const cracks = drawCracks(vfx, 0);
    kit.placeOnGround(cracks, fist, target, caster.facing);
    await kit.tweens.add(vfx.travelMs, (v) => drawCracks(vfx, length * v, cracks), easeInQuad); // same Graphics every frame

    kit.fadeAway(cracks, { ms: 450 });
    void caster.leap(0, HOP_BACK_HEIGHT, HOP_BACK_MS);
  },
};
