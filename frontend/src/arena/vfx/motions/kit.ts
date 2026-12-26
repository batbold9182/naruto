// The toolbox every motion gets: the shared VfxContext (layer, tweens, particles, shake, flash) plus the
// small helpers motions keep repeating. One kit is built per VfxPlayer (createMotionKit).
import { type Container, Graphics, Sprite, type Texture } from "pixi.js";
import type { Fighter } from "../../pixi/Fighter";
import type { EmitOptions } from "../../pixi/Particles";
import { easeInQuad, easeOutCubic } from "../../tween";
import type { Point, VfxContext } from "../context";
import type { VfxDef, VfxTrail } from "../registry";
import { drawShape } from "../shapes/projectiles";

/** On-screen height of a PNG projectile. */
const FX_ART_HEIGHT = 36;
/** The run back home after an attack up close. */
export const RUN_HOME_MS = 380;
/** The caster lunges this long before the attack leaves their hand (reads as a wind-up). */
export const WINDUP_MS = 120;

export interface MotionKit extends VfxContext {
  /** Resolve after `ms` (a pause inside a motion). */
  wait(ms: number): Promise<void>;
  /** Chakra gathers in the caster's hand for `ms`, in the jutsu's colors: the target's warning to guard. */
  charge(vfx: VfxDef, caster: Fighter, ms: number): Promise<void>;
  /** Start the caster's lunge and resolve partway into it, when the attack should leave their hand. */
  windUp(caster: Fighter): Promise<void>;
  /** Put a ground shape (origin = bottom center) at `x` on `floorOf`'s floor, mirrored by `facing`, on the layer. */
  placeOnGround(g: Graphics, x: number, floorOf: Fighter, facing?: 1 | -1): void;
  /** Fade `g` out over `ms` without making `play` wait, then destroy it. `shrink` also sinks it into the ground. */
  fadeAway(g: Graphics, options?: { ms?: number; shrink?: boolean }): void;
  /** Emit this look's trail particles at (x, y). */
  trail(vfx: VfxDef, x: number, y: number): void;
  /** The fx PNG if one was found, else the drawn shape. Points the way the caster faces. */
  makeProjectile(vfx: VfxDef, facing: 1 | -1): Container;
  /** Fly one projectile from `from` to `to` (with its trail); resolves when it lands. */
  flyTo(vfx: VfxDef, facing: 1 | -1, from: Point, to: Point, size?: number): Promise<void>;
  /** A puff of white smoke (a clone appearing or vanishing). */
  poof(at: Point): void;
  /** An expanding, fading ring at `at` (runs on its own; nothing waits for it). */
  ring(at: Point, color: number, radius: number, ms: number): void;
}

/**
 * One motion: what a jutsu looks like from the cast until it reaches the target. For attacks, `run` resolves
 * at the moment of contact. Anything after contact (fading, running home) must run without being awaited.
 */
export interface Motion {
  /** Replaces the kit's `charge` (chakra in the hand) as the warning before the attack. */
  charge?(kit: MotionKit, vfx: VfxDef, caster: Fighter, ms: number): Promise<void>;
  /**
   * Attacks only: how long `run` takes to reach the target. VfxPlayer charges first, so that contact comes
   * HIT_DELAY_MS after the cast, when the server lands the hit.
   */
  contactMs?(vfx: VfxDef): number;
  run(kit: MotionKit, vfx: VfxDef, caster: Fighter, target: Fighter): Promise<void>;
}

/** What a hit looks like where it lands. Fire-and-forget: it runs after the hit and nothing waits for it. */
export type Impact = (kit: MotionKit, vfx: VfxDef, at: Point) => void;

/** Build the kit. `texture` looks up a loaded fx PNG by art key (they arrive after the countdown). */
export function createMotionKit(ctx: VfxContext, texture: (artKey: string) => Texture | undefined): MotionKit {
  const kit: MotionKit = {
    ...ctx,

    wait: (ms) => ctx.tweens.add(ms, () => {}),

    async charge(vfx, caster, ms) {
      if (ms <= 0) return;
      caster.brace();
      const glow = new Graphics()
        .circle(0, 0, 15 * vfx.scale)
        .fill({ color: vfx.color, alpha: 0.45 })
        .circle(0, 0, 7 * vfx.scale)
        .fill({ color: vfx.accent, alpha: 0.9 });
      const release = caster.hold(glow);
      await ctx.tweens.add(
        ms,
        (v) => {
          glow.scale.set(0.25 + 0.75 * v);
          const hand = caster.handPoint();
          ctx.particles.emit({
            ...hand,
            count: 1,
            color: [vfx.color, vfx.accent],
            speed: [20, 50],
            life: [150, 300],
            size: [0.4, 0.8],
            shrink: true,
          });
        },
        easeOutCubic,
      );
      release();
    },

    async windUp(caster) {
      void caster.attack();
      await kit.wait(WINDUP_MS);
    },

    placeOnGround(g, x, floorOf, facing = 1) {
      g.position.set(x, floorOf.groundY);
      g.scale.x = facing;
      ctx.layer.addChild(g);
    },

    fadeAway(g, { ms = 120, shrink = false } = {}) {
      void ctx.tweens
        .add(ms, (v) => {
          g.alpha = 1 - v;
          if (shrink) g.scale.y = 1 - v;
        })
        .then(() => g.destroy());
    },

    trail(vfx, x, y) {
      const trail = TRAILS[vfx.trail];
      if (trail) ctx.particles.emit({ ...trail(vfx), x, y });
    },

    makeProjectile(vfx, facing) {
      const art = texture(vfx.artKey);
      if (!art) return drawShape(vfx, facing);
      const sprite = new Sprite(art);
      sprite.anchor.set(0.5);
      const s = (FX_ART_HEIGHT * vfx.scale) / art.height;
      sprite.scale.set(s * facing, s); // art points right, like characters
      return sprite;
    },

    async flyTo(vfx, facing, from, to, size = 1) {
      const shot = kit.makeProjectile(vfx, facing);
      shot.scale.x *= size;
      shot.scale.y *= size;
      shot.position.set(from.x, from.y);
      ctx.layer.addChild(shot);
      await ctx.tweens.add(
        vfx.travelMs,
        (v) => {
          shot.x = from.x + (to.x - from.x) * v;
          shot.y = from.y + (to.y - from.y) * v;
          if (vfx.spin) shot.rotation = v * Math.PI * 6 * facing;
          kit.trail(vfx, shot.x, shot.y);
        },
        easeInQuad,
      );
      shot.destroy();
    },

    poof(at) {
      ctx.particles.emit({
        ...at,
        count: 16,
        color: [0xffffff, 0xe4e4ea, 0xc8c8d2],
        speed: [30, 110],
        life: [260, 480],
        size: [1.6, 3.4],
        gravity: -30,
      });
    },

    ring(at, color, radius, ms) {
      const ring = new Graphics().circle(0, 0, radius).stroke({ width: 4, color });
      ring.position.set(at.x, at.y);
      ctx.layer.addChild(ring);
      void ctx.tweens
        .add(
          ms,
          (v) => {
            ring.scale.set(0.3 + 1.2 * v);
            ring.alpha = 1 - v;
          },
          easeOutCubic,
        )
        .then(() => ring.destroy());
    },
  };
  return kit;
}

/** Particle settings per trail type (position is filled in per frame). */
const TRAILS: Record<VfxTrail, ((vfx: VfxDef) => Omit<EmitOptions, "x" | "y">) | null> = {
  none: null,
  embers: (vfx) => ({
    count: 2,
    color: [vfx.color, vfx.accent],
    speed: [10, 40],
    angle: [-Math.PI, 0],
    life: [250, 450],
    size: [0.6, 1.2],
    gravity: -40,
    shrink: true,
  }),
  droplets: (vfx) => ({
    count: 1,
    color: [vfx.color, vfx.accent],
    speed: [10, 30],
    life: [300, 500],
    size: [0.4, 0.8],
    gravity: 320,
  }),
  dust: () => ({
    count: 1,
    color: [0x8a7560, 0x6b5a48],
    speed: [5, 20],
    life: [300, 500],
    size: [0.8, 1.4],
    gravity: -10,
  }),
  chakra: (vfx) => ({ count: 1, color: [vfx.color, vfx.accent], speed: [5, 15], life: [200, 400], size: [0.4, 0.8] }),
};
