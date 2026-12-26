// Rasengan, Chidori, Raikiri: the jutsu forms in the caster's hand, they run at the target and
// resolve at contact, then run back home on their own.
import { easeInQuad, easeOutCubic } from "../../tween";
import { Container, Graphics } from "pixi.js";
import { RUSH_GAP, stopShortX } from "../geometry";
import type { VfxDef } from "../registry";
import { drawArcs } from "../shapes/impacts";
import { RUN_HOME_MS, type Motion, type MotionKit } from "./kit";

/** The jutsu forms in the hand this long before the caster runs. */
const RUSH_CHARGE_MS = 160;
/** Lightning in the hand changes shape this often. */
const CRACKLE_MS = 45;
const CRACKLE_RADIUS = 24;

export const rush: Motion = {
  contactMs: (vfx) => RUSH_CHARGE_MS + vfx.travelMs,
  async run(kit, vfx, caster, target) {
    const jutsu = new Container();
    jutsu.addChild(kit.makeProjectile(vfx, caster.facing));
    const release = caster.hold(jutsu);
    if (vfx.element === "lightning") crackle(kit, vfx, jutsu);
    const offset = stopShortX(caster.x, target.x, caster.facing, RUSH_GAP) - caster.x;
    await kit.wait(RUSH_CHARGE_MS); // let it form before running
    await caster.dash(offset, vfx.travelMs, easeInQuad, () => {
      const hand = caster.handPoint();
      kit.trail(vfx, hand.x, hand.y);
    });
    release(); // spent on contact; the impact burst takes its place
    void caster.dash(0, RUN_HOME_MS, easeOutCubic);
  },
};

/** Lightning arcs around the jutsu in the hand, until it's spent. */
function crackle(kit: MotionKit, vfx: VfxDef, jutsu: Container): void {
  const arcs = drawArcs(vfx, CRACKLE_RADIUS, new Graphics(), 6);
  jutsu.addChild(arcs);
  const totalMs = RUSH_CHARGE_MS + vfx.travelMs;
  let lastDraw = 0;
  void kit.tweens.add(totalMs, (v) => {
    const elapsed = v * totalMs;
    if (kit.calm || arcs.destroyed || elapsed - lastDraw < CRACKLE_MS) return;
    drawArcs(vfx, CRACKLE_RADIUS, arcs, 6);
    lastDraw = elapsed;
  });
}
