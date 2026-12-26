// Lava Burst: the ground under the target melts, then burning rocks and a fountain of lava burst out around them.
import type { Fighter } from "../../pixi/Fighter";
import { easeOutCubic } from "../../tween";
import type { VfxDef } from "../registry";
import { drawLavaPool, drawLavaRocks } from "../shapes/lava";
import type { Motion, MotionKit } from "./kit";

/** The ground glows and rumbles this long: the last warning. */
const MELT_MS = 260;
const BURST_MS = 170;
/** The rocks stand there burning, then sink. */
const BURN_MS = 260;
const SINK_MS = 320;
const COOL_MS = 520;

const SMOKE = [0x3a3232, 0x5a4c48] as const;

export const lava: Motion = {
  contactMs: () => MELT_MS + BURST_MS,
  async run(kit, vfx, caster, target) {
    const { x } = target;
    const pool = drawLavaPool(vfx);
    const back = drawLavaRocks(vfx, "back");
    const front = drawLavaRocks(vfx, "front");
    kit.placeOnGround(pool, x, target);
    kit.placeOnGround(back, x, target);
    kit.placeOnGround(front, x, target);
    kit.behind.addChild(pool, back); // the target stands in the middle of it
    back.scale.set(vfx.scale, 0);
    front.scale.set(vfx.scale, 0);

    kit.shake(vfx.shake / 4, MELT_MS);
    await kit.tweens.add(
      MELT_MS,
      (v) => {
        pool.scale.set(vfx.scale * v);
        embers(kit, vfx, target, 1);
      },
      easeOutCubic,
    );

    void caster.attack();
    fountain(kit, vfx, target);
    await kit.tweens.add(
      BURST_MS,
      (v) => {
        back.scale.y = vfx.scale * v;
        front.scale.y = vfx.scale * v;
      },
      easeOutCubic,
    );

    void kit.tweens
      .add(BURN_MS, () => embers(kit, vfx, target, 2))
      .then(() => {
        for (const rocks of [back, front]) kit.fadeAway(rocks, { ms: SINK_MS, shrink: true });
        kit.fadeAway(pool, { ms: COOL_MS });
      });
  },
};

/** Sparks floating up from the melted ground. */
function embers(kit: MotionKit, vfx: VfxDef, target: Fighter, count: number): void {
  kit.particles.emit({
    x: target.x + (Math.random() * 2 - 1) * 45 * vfx.scale,
    y: target.groundY,
    count,
    color: [vfx.color, vfx.accent],
    speed: [30, 90],
    angle: [-Math.PI * 0.65, -Math.PI * 0.35],
    life: [300, 600],
    size: [0.5, 1.1],
    gravity: -60,
    shrink: true,
  });
}

/** Where lava spouts out of the pool, from its middle, and how much it leans outward (radians). */
const SPOUTS = [
  { x: -42, lean: -0.3 },
  { x: -16, lean: -0.1 },
  { x: 14, lean: 0.1 },
  { x: 40, lean: 0.3 },
] as const;

/** Drops of lava thrown high that fall back down, and dark smoke. */
function fountain(kit: MotionKit, vfx: VfxDef, target: Fighter): void {
  for (const { x, lean } of SPOUTS) {
    const at = { x: target.x + x * vfx.scale, y: target.groundY };
    const up = -Math.PI / 2 + lean;
    kit.particles.emit({
      ...at,
      count: 4,
      color: SMOKE,
      speed: [40, 150],
      angle: [up - 0.6, up + 0.6],
      life: [450, 850],
      size: [1.4, 3],
      gravity: -50,
    });
    kit.particles.emit({
      ...at,
      count: 10,
      color: [vfx.color, vfx.color, vfx.accent, 0xd13a0a],
      speed: [170, 460],
      angle: [up - 0.3, up + 0.3],
      life: [600, 1000],
      size: [0.6, 1.7],
      gravity: 750,
    });
  }
}
