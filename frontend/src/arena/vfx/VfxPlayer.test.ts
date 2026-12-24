import { ALL_JUTSUS, HIT_DELAY_MS } from "@naruto/shared";
import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";
import type { Fighter } from "../pixi/Fighter";
import type { Particles } from "../pixi/Particles";
import { Tweens } from "../tween";
import { MOTIONS } from "./motions";
import { resolveVfx } from "./registry";
import { VfxPlayer } from "./VfxPlayer";

const FRAME_MS = 5;

/** Just enough of a Fighter for the motions; dashes take real tween time. */
function fakeFighter(tweens: Tweens, x: number, facing: 1 | -1): Fighter {
  return {
    x,
    groundY: 232,
    facing,
    handPoint: () => ({ x: x + facing * 40, y: 150 }),
    center: () => ({ x, y: 170 }),
    hold: () => () => {},
    brace: () => {},
    attack: async () => {},
    dash: (_offset: number, ms: number) => tweens.add(ms, () => {}),
  } as unknown as Fighter;
}

/** Cast `jutsuId` and return how long the motion took to reach the target. */
async function timeToContact(jutsuId: string): Promise<number> {
  const tweens = new Tweens();
  const player = new VfxPlayer({
    layer: new Container(),
    tweens,
    particles: { emit: () => {} } as unknown as Particles,
    shake: () => {},
    flash: () => {},
    calm: false,
  });
  let done = false;
  const vfx = resolveVfx(jutsuId);
  void player.cast(vfx, fakeFighter(tweens, 130, 1), fakeFighter(tweens, 540, -1)).then(() => (done = true));
  let ms = 0;
  for (; !done && ms < 5000; ms += FRAME_MS) {
    tweens.update(FRAME_MS);
    await new Promise((resolve) => setImmediate(resolve)); // let the motion start its next tween
  }
  return ms;
}

const attacks = ALL_JUTSUS.filter((j) => MOTIONS[resolveVfx(j.id).motion].contactMs);

describe("VfxPlayer", () => {
  it.each(attacks.map((j) => j.id))("%s reaches the target when the server lands the hit", async (id) => {
    const ms = await timeToContact(id);
    expect(ms).toBeGreaterThanOrEqual(HIT_DELAY_MS);
    expect(ms).toBeLessThanOrEqual(HIT_DELAY_MS + 30); // a frame lost between tweens
  });

  it("every attack leaves time to charge, so the target gets a warning", () => {
    for (const { id } of attacks) {
      const vfx = resolveVfx(id);
      expect(HIT_DELAY_MS - MOTIONS[vfx.motion].contactMs!(vfx), id).toBeGreaterThanOrEqual(100);
    }
  });

  it("only attacks without damage are harmless", () => {
    expect(resolveVfx("fizzle").harmless).toBe(true);
    expect(resolveVfx("fireball").harmless).toBe(false);
    expect(resolveVfx("amaterasu").harmless).toBe(false); // 0 power, but it burns
  });
});
