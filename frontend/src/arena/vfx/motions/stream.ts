// Gamayu Endan: Jiraiya breathes a jet of burning oil that washes over the target.
import { Graphics } from "pixi.js";
import { easeInQuad } from "../../tween";
import { drawJet } from "../shapes/streams";
import type { Motion } from "./kit";

/** After reaching the target it keeps burning this long, then dies down from the mouth. */
const BURN_MS = 160;
const DIE_MS = 240;
/** His mouth, from his eyes. */
const MOUTH = { x: 10, y: 17 };

export const stream: Motion = {
  contactMs: (vfx) => vfx.travelMs,
  async run(kit, vfx, caster, target) {
    caster.brace();
    const face = caster.facePoint();
    const mouth = { x: face.x + caster.facing * MOUTH.x, y: face.y + MOUTH.y };
    const to = target.center();
    const length = Math.abs(to.x - mouth.x);
    const drop = to.y - mouth.y;
    const jet = new Graphics();
    jet.position.set(mouth.x, mouth.y);
    jet.scale.x = caster.facing;
    kit.layer.addChild(jet);
    const draw = (from: number, front: number, phase: number) => {
      drawJet(jet, vfx, { length, drop, from, to: front, phase });
      kit.trail(vfx, mouth.x + caster.facing * length * front, mouth.y + drop * front);
    };

    await kit.tweens.add(vfx.travelMs, (v) => draw(0, v, v), easeInQuad);
    void kit.tweens
      .add(BURN_MS, (v) => draw(0, 1, 1 + v))
      .then(() => {
        caster.relax();
        return kit.tweens.add(DIE_MS, (v) => {
          draw(v, 1, 2 + v);
          jet.alpha = 1 - v * v;
        });
      })
      .then(() => jet.destroy());
  },
};
