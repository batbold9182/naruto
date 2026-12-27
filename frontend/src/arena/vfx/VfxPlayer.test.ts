import { ALL_JUTSUS, FUSED_JUTSUS, FUSIONS, HIT_DELAY_MS, JUTSU_BY_ID, dealsDamage } from "@naruto/shared";
import { Container } from "pixi.js";
import { describe, expect, it } from "vitest";
import type { Fighter } from "../pixi/Fighter";
import type { EmitOptions, Particles } from "../pixi/Particles";
import { Tweens } from "../tween";
import { MOTIONS } from "./motions";
import { ELEMENT_COLORS, resolveVfx } from "./registry";
import { MIN_MERGE_MS } from "./motions/merge";
import { VfxPlayer } from "./VfxPlayer";

const FRAME_MS = 5;

/** Just enough of a Fighter for the motions; dashes take real tween time. */
function fakeFighter(tweens: Tweens, x: number, facing: 1 | -1, hold = () => () => {}): Fighter {
  return {
    x,
    groundY: 232,
    facing,
    handPoint: () => ({ x: x + facing * 40, y: 150 }),
    center: () => ({ x, y: 170 }),
    facePoint: () => ({ x: x + facing * 20, y: 130 }),
    relax: () => {},
    hold,
    brace: () => {},
    attack: async () => {},
    copy: () => new Container(),
    setGhostly: () => {},
    dash: (_offset: number, ms: number) => tweens.add(ms, () => {}),
    leap: (_offset: number, _height: number, ms: number) => tweens.add(ms, () => {}),
    spin: (_turns: number, ms: number) => tweens.add(ms, () => {}),
  } as unknown as Fighter;
}

/** For every fusion: the result, and one jutsu of each element that makes it. */
const fusions = FUSIONS.map(({ a, b, result }) => {
  const castable = (element: string) => ALL_JUTSUS.find((j) => j.element === element && j.signs.length > 0)!.id;
  return { result, a, b, fusedFrom: [castable(a), castable(b)] as [string, string] };
});

function setup() {
  const tweens = new Tweens();
  const layer = new Container();
  const behind = new Container();
  const emitted: EmitOptions[] = [];
  const particles = { emit: (options: EmitOptions) => void emitted.push(options) } as unknown as Particles;
  const player = new VfxPlayer({ layer, behind, tweens, particles, shake: () => {}, flash: () => {}, calm: false });
  return { tweens, layer, behind, player, emitted };
}

/** Cast `jutsuId` and return how long the motion took to reach the target. */
async function timeToContact(jutsuId: string, fusedFrom?: [string, string]): Promise<number> {
  const { tweens, player } = setup();
  let done = false;
  const vfx = resolveVfx(jutsuId);
  const [caster, target] = [fakeFighter(tweens, 130, 1), fakeFighter(tweens, 540, -1)];
  void player.cast(vfx, caster, target, fusedFrom).then(() => (done = true));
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

  it.each(fusions)("$a + $b merge in the hand, and $result still lands on time", async ({ result, fusedFrom }) => {
    const ms = await timeToContact(result, fusedFrom);
    expect(ms).toBeGreaterThanOrEqual(HIT_DELAY_MS);
    expect(ms).toBeLessThanOrEqual(HIT_DELAY_MS + 30);
  });

  it.each(fusions)("$result has time to merge, and shows both elements while it does", async (fusion) => {
    const vfx = resolveVfx(fusion.result);
    const mergeMs = HIT_DELAY_MS - MOTIONS[vfx.motion].contactMs!(vfx);
    expect(mergeMs).toBeGreaterThanOrEqual(MIN_MERGE_MS);

    const { tweens, layer, player, emitted } = setup();
    void player.cast(vfx, fakeFighter(tweens, 130, 1), fakeFighter(tweens, 540, -1), fusion.fusedFrom);
    for (let ms = 0; ms < mergeMs / 2; ms += 20) tweens.update(20);
    const seen = new Set(emitted.flatMap((e) => e.color));
    for (const id of fusion.fusedFrom) expect(seen).toContain(ELEMENT_COLORS[JUTSU_BY_ID.get(id)!.element]);
    // On the effect layer, so the caster's own wall (usually half of the fusion) doesn't hide them.
    expect(layer.children[0]?.children.filter((orb) => orb.visible)).toHaveLength(2);
  });

  it.each(fusions)("$result leaves nothing behind after merging", async ({ result, fusedFrom }) => {
    const { tweens, layer, behind, player } = setup();
    const target = fakeFighter(tweens, 540, -1);
    const vfx = resolveVfx(result);
    void player.cast(vfx, fakeFighter(tweens, 130, 1), target, fusedFrom).then(() => player.impact(vfx, target));
    for (let ms = 0; ms < 3000; ms += 20) {
      tweens.update(20);
      await new Promise((resolve) => setImmediate(resolve));
    }
    expect([layer.children.length, behind.children.length, tweens.size]).toEqual([0, 0, 0]);
  });

  it("every jutsu that does damage has an attack you can see coming", () => {
    for (const jutsu of [...ALL_JUTSUS, ...FUSED_JUTSUS].filter(dealsDamage)) {
      expect(MOTIONS[resolveVfx(jutsu.id).motion].contactMs, jutsu.id).toBeDefined();
    }
  });

  it.each(attacks.map((j) => j.id))("%s leaves nothing behind when it's over", async (id) => {
    const { tweens, layer, behind, player } = setup();
    const target = fakeFighter(tweens, 540, -1);
    const vfx = resolveVfx(id);
    void player.cast(vfx, fakeFighter(tweens, 130, 1), target).then(() => player.impact(vfx, target));
    for (let ms = 0; ms < 3000; ms += 20) {
      tweens.update(20);
      await new Promise((resolve) => setImmediate(resolve));
    }
    expect([layer.children.length, behind.children.length, tweens.size]).toEqual([0, 0, 0]);
  });

  it("every attack leaves time to charge, so the target gets a warning", () => {
    for (const { id } of attacks) {
      const vfx = resolveVfx(id);
      expect(HIT_DELAY_MS - MOTIONS[vfx.motion].contactMs!(vfx), id).toBeGreaterThanOrEqual(100);
    }
  });

  it("shows exactly the guards that are up, and cleans up even if one breaks while rising", async () => {
    const { tweens, layer, player } = setup();
    const fighter = fakeFighter(tweens, 130, 1);
    player.showGuards(fighter, ["earth_wall"]);
    player.showGuards(fighter, ["earth_wall", "substitution"]); // nothing drawn twice
    expect(layer.children).toHaveLength(1);
    tweens.update(50);
    player.showGuards(fighter, ["clone"]);
    expect(layer.children).toHaveLength(2); // the wall sinks while the clone steps out
    player.showGuards(fighter, []);
    for (let i = 0; i < 10; i++) {
      tweens.update(50);
      await new Promise((resolve) => setImmediate(resolve));
    }
    expect(layer.children).toHaveLength(0);
  });

  it("only attacks without damage are harmless", () => {
    expect(resolveVfx("fizzle").harmless).toBe(true);
    expect(resolveVfx("fireball").harmless).toBe(false);
    expect(resolveVfx("amaterasu").harmless).toBe(false); // 0 power, but it burns
  });

  it("Lee never holds chakra in his hand: he can't use ninjutsu", async () => {
    const heldBy = async (jutsuId: string) => {
      const { tweens, player } = setup();
      let held = 0;
      const lee = fakeFighter(tweens, 130, 1, () => {
        held++;
        return () => {};
      });
      void player.cast(resolveVfx(jutsuId), lee, fakeFighter(tweens, 540, -1));
      for (let ms = 0; ms < HIT_DELAY_MS + 100; ms += 20) {
        tweens.update(20);
        await new Promise((resolve) => setImmediate(resolve));
      }
      return held;
    };
    expect(await heldBy("chidori")).toBeGreaterThan(0);
    expect(await heldBy("konoha_senpu")).toBe(0);
    expect(await heldBy("omote_renge")).toBe(0);
  });
});
