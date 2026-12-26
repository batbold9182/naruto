import { Graphics, type Sprite, Texture, TextureSource, type Container } from "pixi.js";
import { describe, expect, it } from "vitest";
import { Tweens, linear } from "../tween";
import { Fighter } from "./Fighter";
import type { FighterTextures } from "./textures";

const texture = (label: string) =>
  new Texture({ label, source: new TextureSource({ resource: {}, width: 200, height: 200 }) });
const idle = texture("idle");
const allPoses: FighterTextures = {
  idle,
  cast: texture("cast"),
  hurt: texture("hurt"),
  ko: texture("ko"),
  run: texture("run"),
  jump: texture("jump"),
};
/** What the loader gives a character with only an idle image. */
const idleOnly: FighterTextures = { idle, cast: idle, hurt: idle, ko: idle, run: idle, jump: idle };

function setup(textures: FighterTextures, facing: 1 | -1 = 1) {
  const tweens = new Tweens();
  const fighter = new Fighter({ x: 100, groundY: 200, facing, height: 140, placeholder: new Graphics(), tweens });
  fighter.setTextures(textures);
  const body = fighter.view.children[0] as Container;
  /** The image on screen, and which way it faces (1 = right). */
  const pose = () => (body.children[0] as Sprite).texture.label;
  const faces = () => Math.sign(body.scale.x);
  return { tweens, fighter, body, pose, faces };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

describe("Fighter hands", () => {
  it("charges at chest height, below the face", () => {
    const { fighter } = setup(allPoses);
    fighter.brace();
    expect(fighter.handPoint().y).toBeGreaterThan(fighter.facePoint().y + 20);
  });
});

describe("Fighter knockout", () => {
  it("lies flat on the ground if the art is already lying down", () => {
    const { tweens, fighter, body, pose } = setup(allPoses);
    void fighter.ko();
    tweens.update(1000);
    expect(pose()).toBe("ko");
    expect(body.rotation).toBe(0);
    expect(body.y).toBeCloseTo(0);
  });

  it("tips a standing image over backwards", () => {
    for (const facing of [1, -1] as const) {
      const { tweens, fighter, body } = setup(idleOnly, facing);
      void fighter.ko();
      tweens.update(1000);
      expect(body.rotation * facing).toBeLessThan(-1.4);
    }
  });
});

describe("Fighter dash", () => {
  it.each([1, -1] as const)("runs to the target, then turns around to run home (facing %i)", async (facing) => {
    const { tweens, fighter, pose, faces } = setup(allPoses, facing);
    void fighter.dash(200 * facing, 100, linear);
    tweens.update(50);
    expect([pose(), faces()]).toEqual(["run", facing]);
    tweens.update(50);
    await settle();

    void fighter.dash(0, 100, linear);
    tweens.update(50);
    expect([pose(), faces()]).toEqual(["run", -facing]);
    tweens.update(50);
    await settle();
    expect([pose(), faces()]).toEqual(["idle", facing]);
    expect(fighter.view.x).toBe(100);
  });

  it("keeps the jutsu in the running fist, which is lower than in the cast pose", () => {
    const { fighter } = setup(allPoses);
    const orb = new Graphics();
    fighter.brace();
    fighter.hold(orb);
    const castY = orb.y;
    void fighter.dash(200, 100, linear);
    expect(orb.y).toBeGreaterThan(castY);
    expect(fighter.handPoint().y).toBe(200 + orb.y);
  });

  it("goes back to running after being hit on the way home", async () => {
    const { tweens, fighter, pose } = setup(allPoses);
    void fighter.dash(200, 0, linear);
    void fighter.dash(0, 1000, linear);
    void fighter.hurt();
    expect(pose()).toBe("hurt");
    tweens.update(400);
    await settle();
    expect(pose()).toBe("run");
  });

  it("a new attack on the way home keeps its cast pose, facing the target", async () => {
    const { tweens, fighter, pose, faces } = setup(allPoses);
    void fighter.dash(200, 0, linear);
    void fighter.dash(0, 100, linear);
    fighter.brace();
    tweens.update(100);
    await settle();
    expect([pose(), faces()]).toEqual(["cast", 1]);
  });

  it("knocked out on the way home: stays down, facing the target", async () => {
    const { tweens, fighter, pose, faces } = setup(allPoses);
    void fighter.dash(200, 0, linear);
    void fighter.dash(0, 100, linear);
    void fighter.ko();
    tweens.update(1000);
    await settle();
    expect([pose(), faces()]).toEqual(["ko", 1]);
  });
});

describe("Fighter leap and spin", () => {
  it("back in place after a leap, it stands up again", async () => {
    const { tweens, fighter, pose } = setup(allPoses);
    void fighter.leap(40, 50, 100);
    tweens.update(100);
    await settle();
    void fighter.leap(0, 20, 100);
    tweens.update(100);
    await settle();
    expect([pose(), fighter.view.x]).toEqual(["idle", 100]);
  });

  it("leaps in an arc in the jump pose and lands on the ground", async () => {
    const { tweens, fighter, pose } = setup(allPoses);
    void fighter.leap(150, 60, 100);
    tweens.update(50);
    expect(pose()).toBe("jump");
    expect(fighter.view.y).toBeCloseTo(140);
    tweens.update(50);
    await settle();
    expect(fighter.view.x).toBe(250);
    expect(fighter.view.y).toBeCloseTo(200);
  });

  it("spins around and ends up facing the target", async () => {
    const { tweens, fighter, faces } = setup(allPoses, -1);
    void fighter.spin(2, 100);
    tweens.update(25); // half a turn
    expect(faces()).toBe(1);
    tweens.update(75);
    await settle();
    expect(faces()).toBe(-1);
  });
});
