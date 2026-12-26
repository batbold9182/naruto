// Leaf Hurricane: Lee runs in and whirls around in a spinning kick, with rings of wind around him.
import { Graphics } from "pixi.js";
import { easeInQuad, easeOutCubic } from "../../tween";
import { RUSH_GAP, stopShortX } from "../geometry";
import { RUN_HOME_MS, type Motion } from "./kit";
import { digIn, kickUpDust } from "./taijutsu";

/** He spins this long before the kick connects, and as long again after. */
const SPIN_MS = 160;
const TURNS = 2;
const RINGS = 3;

export const whirlwind: Motion = {
  charge: digIn,
  contactMs: (vfx) => vfx.travelMs + SPIN_MS,
  async run(kit, vfx, caster, target) {
    const offset = stopShortX(caster.x, target.x, caster.facing, RUSH_GAP) - caster.x;
    await caster.dash(offset, vfx.travelMs, easeInQuad, () => kickUpDust(kit, caster));

    const wind = new Graphics();
    kit.layer.addChild(wind);
    void kit.tweens
      .add(SPIN_MS * 2, (v) => {
        const { x, y } = caster.center();
        wind.position.set(x, y);
        wind.clear();
        for (let i = 0; i < RINGS; i++) {
          // Flat arcs at different heights, turning at different speeds.
          const start = v * Math.PI * 2 * (TURNS + i * 0.5) + i * 2;
          const [rx, ry, cy] = [46 + i * 8, 10 + i * 2, 34 - i * 30];
          for (let step = 0; step <= 12; step++) {
            const a = start + (step / 12) * Math.PI * 1.3;
            const [px, py] = [Math.cos(a) * rx, cy + Math.sin(a) * ry];
            if (step === 0) wind.moveTo(px, py);
            else wind.lineTo(px, py);
          }
          wind.stroke({ width: 4 - i * 0.7, color: i % 2 ? vfx.accent : vfx.color, alpha: 0.9 * (1 - v * v) });
        }
      })
      .then(() => wind.destroy());

    void caster.spin(TURNS, SPIN_MS * 2).then(() => caster.dash(0, RUN_HOME_MS, easeOutCubic));
    await kit.wait(SPIN_MS);
  },
};
