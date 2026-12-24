// How an active guard looks. The arena shows one while the server lists it in the fighter's `guards`, so it
// disappears exactly when it runs out, breaks or is used. One look per kind of guard, in GUARD_LOOKS.
import type { Guard } from "@naruto/shared";
import type { Fighter } from "../pixi/Fighter";
import type { EmitOptions } from "../pixi/Particles";
import { easeInQuad, easeOutCubic, linear } from "../tween";
import type { Point } from "./context";
import type { MotionKit } from "./motions/kit";
import type { VfxDef } from "./registry";
import { drawLog, drawWall } from "./shapes/ground";

/** Walls and clones stand this far in front of the fighter; blocked attacks hit there. */
export const GUARD_GAP = 58;

/** Put the guard up; returns how to take it away. */
export type GuardLook = (kit: MotionKit, vfx: VfxDef, fighter: Fighter) => () => void;

/** Water Wall, Earth Wall: rises in front of the fighter, sinks when it's gone. */
const shield: GuardLook = (kit, vfx, fighter) => {
  const earth = vfx.element === "earth";
  const x = fighter.x + fighter.facing * GUARD_GAP;
  const wall = drawWall(vfx, earth ? "earth" : "water");
  kit.placeOnGround(wall, x, fighter);
  wall.scale.y = 0;
  let up = true;
  void kit.tweens.add(200, (v) => up && (wall.scale.y = v), easeOutCubic);

  const debris: Omit<EmitOptions, "x" | "y"> = {
    count: 14,
    color: earth ? [0x8a7560, 0x6b5a48] : [vfx.color, vfx.accent],
    speed: [40, 130],
    angle: [-2.6, -0.5],
    life: [300, 600],
    size: [0.6, 1.4],
    gravity: 340,
  };
  kit.particles.emit({ ...debris, x, y: fighter.groundY });
  return () => {
    up = false;
    kit.particles.emit({ ...debris, x, y: fighter.groundY - 30 });
    kit.fadeAway(wall, { ms: 250, shrink: true });
  };
};

/** Clone: a see-through copy stands in front of the fighter, and goes up in smoke. */
const decoy: GuardLook = (kit, _vfx, fighter) => {
  const copy = fighter.copy();
  copy.alpha = 0.6;
  kit.layer.addChild(copy);
  const x = fighter.x + fighter.facing * GUARD_GAP;
  let up = true;
  void kit.tweens.add(200, (v) => up && (copy.x = fighter.x + (x - fighter.x) * v), easeOutCubic);
  return () => {
    up = false;
    smoke(kit, { x, y: fighter.center().y });
    copy.destroy({ children: true });
  };
};

/** Substitution: the fighter turns see-through while they're ready to dodge. */
const dodge: GuardLook = (_kit, _vfx, fighter) => {
  fighter.setGhostly(true);
  return () => fighter.setGhostly(false);
};

export const GUARD_LOOKS: Record<Guard["kind"], GuardLook> = { shield, decoy, dodge };

/** Substitution used: a smoke puff, a log falls where the fighter stood, and the fighter blinks. */
export function playDodge(kit: MotionKit, fighter: Fighter): void {
  smoke(kit, fighter.center());
  void fighter.blink();
  const log = drawLog();
  log.position.set(fighter.x + fighter.facing * 6, fighter.groundY - 40);
  kit.layer.addChild(log);
  void kit.tweens
    .add(
      900,
      (v) => {
        log.y = fighter.groundY - 40 + 40 * easeInQuad(Math.min(1, v * 2));
        log.rotation = fighter.facing * 0.4 * v;
        log.alpha = v < 0.6 ? 1 : 1 - (v - 0.6) / 0.4;
      },
      linear,
    )
    .then(() => log.destroy());
}

function smoke(kit: MotionKit, at: Point): void {
  kit.particles.emit({
    ...at,
    count: 24,
    color: [0xd9d4cc, 0xb9b2a8, 0xf2ebe3],
    speed: [20, 70],
    life: [500, 900],
    size: [1.8, 3],
    gravity: -30,
  });
}
