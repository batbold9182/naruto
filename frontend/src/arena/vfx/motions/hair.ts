// Wild Lion's Mane: Jiraiya's hair shoots out to the target, squeezes (the implode impact) and pulls back.
import { Graphics } from "pixi.js";
import { easeInQuad, easeOutCubic } from "../../tween";
import { drawHair } from "../shapes/streams";
import type { Motion } from "./kit";

const HOLD_MS = 280;
const PULL_BACK_MS = 240;

export const hair: Motion = {
  contactMs: (vfx) => vfx.travelMs,
  async run(kit, vfx, caster, target) {
    caster.brace();
    // From the back of his head, drawn behind both fighters, so it doesn't cover his face.
    const from = { x: caster.center().x, y: caster.facePoint().y };
    const to = target.center();
    const length = Math.abs(to.x - from.x);
    const drop = to.y - from.y;
    const locks = new Graphics();
    locks.position.set(from.x, from.y);
    locks.scale.x = caster.facing;
    kit.behind.addChild(locks);
    const draw = (reach: number, phase: number) => drawHair(locks, vfx, { length, drop, reach, phase });

    await kit.tweens.add(vfx.travelMs, (v) => draw(v, v), easeInQuad);
    void kit.tweens
      .add(HOLD_MS, (v) => draw(1, 1 + v * 0.5))
      .then(() => kit.tweens.add(PULL_BACK_MS, (v) => draw(1 - v, 1.5 - v * 0.5), easeOutCubic))
      .then(() => {
        locks.destroy();
        caster.relax();
      });
  },
};
