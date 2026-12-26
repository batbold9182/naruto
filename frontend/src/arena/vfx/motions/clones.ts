// Shadow Clone: clones appear in a puff of smoke, run at the target one after another and vanish as they hit.
import { easeInQuad } from "../../tween";
import { RUSH_GAP, stopShortX } from "../geometry";
import type { Motion } from "./kit";

/** The clones stand there this long before they run. */
const APPEAR_MS = 160;
const STAGGER_MS = 90;
/** Where each clone starts, from the caster: forward, and down (nearer the viewer). The first one hits first. */
const CLONES = [
  { forward: 62, down: 0 },
  { forward: 24, down: 12 },
  { forward: -34, down: -7 },
] as const;

export const clones: Motion = {
  contactMs: (vfx) => APPEAR_MS + vfx.travelMs, // the first clone
  async run(kit, vfx, caster, target) {
    const { facing } = caster;
    const chest = caster.groundY - caster.center().y;
    void caster.attack();

    const attacks = CLONES.map(async ({ forward, down }, i) => {
      const clone = caster.copy("run");
      const start = clone.x + facing * forward;
      const stop = stopShortX(start, target.x, facing, RUSH_GAP - i * 12);
      clone.position.set(start, clone.y + down);
      kit.layer.addChild(clone);
      kit.poof({ x: start, y: clone.y - chest });

      await kit.wait(APPEAR_MS + i * STAGGER_MS);
      await kit.tweens.add(vfx.travelMs, (v) => (clone.x = start + (stop - start) * v), easeInQuad);
      kit.poof({ x: clone.x, y: clone.y - chest });
      clone.destroy({ children: true });
    });
    await attacks[0];
  },
};
