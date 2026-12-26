// Primary Lotus: Lee runs in, leaps high and slams down on the target.
import { easeInQuad, easeOutCubic } from "../../tween";
import { RUSH_GAP, stopShortX } from "../geometry";
import { RUN_HOME_MS, type Motion } from "./kit";
import { digIn, kickUpDust } from "./taijutsu";

const LEAP_MS = 280;
const LEAP_HEIGHT = 75;
/** He jumps off this far from the target. */
const TAKE_OFF_GAP = 190;

export const lotus: Motion = {
  charge: digIn,
  contactMs: (vfx) => vfx.travelMs + LEAP_MS,
  async run(kit, vfx, caster, target) {
    const stopAt = (gap: number) => stopShortX(caster.x, target.x, caster.facing, gap) - caster.x;
    await caster.dash(stopAt(TAKE_OFF_GAP), vfx.travelMs, easeInQuad, () => kickUpDust(kit, caster));
    kickUpDust(kit, caster, 8);
    await caster.leap(stopAt(RUSH_GAP), LEAP_HEIGHT, LEAP_MS);
    // Landing: dust and a ring, then he runs home.
    kickUpDust(kit, caster, 18);
    kit.ring({ x: caster.center().x, y: caster.groundY }, vfx.accent, 45, 300);
    void caster.dash(0, RUN_HOME_MS, easeOutCubic);
  },
};
