// What Lee's moves share: he can't use ninjutsu, so instead of chakra in his hand he kicks up dust.
import type { MotionKit } from "./kit";
import type { Fighter } from "../../pixi/Fighter";
import type { VfxDef } from "../registry";

/** A small puff of dust at the caster's feet. */
export function kickUpDust(kit: MotionKit, caster: Fighter, count = 1): void {
  kit.particles.emit({
    x: caster.center().x,
    y: caster.groundY,
    count,
    color: [0xb8a58c, 0x8a7560],
    speed: [30, 90],
    angle: [-Math.PI, 0], // up and to the sides
    life: [250, 450],
    size: [0.6, 1.3],
    gravity: 60,
    shrink: true,
  });
}

/** The warning before the attack: he braces while dust rises around his feet. */
export async function digIn(kit: MotionKit, _vfx: VfxDef, caster: Fighter, ms: number): Promise<void> {
  caster.brace();
  await kit.tweens.add(ms, () => kickUpDust(kit, caster));
}
