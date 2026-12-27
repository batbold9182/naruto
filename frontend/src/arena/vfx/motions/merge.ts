// A fusion's warning, instead of chakra in the hand: two orbs in the colors of the jutsus that fused spiral
// into each other and become the new jutsu's chakra.
import type { Element } from "@naruto/shared";
import { Container } from "pixi.js";
import type { Fighter } from "../../pixi/Fighter";
import { easeOutCubic } from "../../tween";
import { ELEMENT_ACCENTS, ELEMENT_COLORS, type VfxDef } from "../registry";
import { drawGlow } from "../shapes/projectiles";
import type { MotionKit } from "./kit";

/** A merge shorter than this is too quick to see. Every fusion's motion must leave this much time (tested). */
export const MIN_MERGE_MS = 300;
/** The orbs meet after this share of the time; the rest is the new chakra growing. */
const MEET = 0.7;
/** How far from the hand the orbs start, and how often they circle it. */
const ORBIT = 40;
const TURNS = 1.25;

export async function merge(
  kit: MotionKit,
  vfx: VfxDef,
  elements: readonly [Element, Element],
  caster: Fighter,
  ms: number,
): Promise<void> {
  caster.brace();
  const orbs = elements.map((element) => ({
    colors: [ELEMENT_COLORS[element], ELEMENT_ACCENTS[element]],
    view: drawGlow(ELEMENT_COLORS[element], ELEMENT_ACCENTS[element], 1),
  }));
  const fused = drawGlow(vfx.color, vfx.accent, vfx.scale);
  fused.visible = false;
  const group = new Container();
  group.addChild(...orbs.map((orb) => orb.view), fused);
  kit.layer.addChild(group); // in front of the caster's own wall, which is often half of the fusion

  await kit.tweens.add(ms, (v) => {
    const hand = caster.handPoint();
    group.position.set(hand.x, hand.y);
    if (v < MEET) {
      const t = v / MEET;
      const radius = ORBIT * (1 - t * t);
      const turned = kit.calm ? 0 : caster.facing * 2 * Math.PI * TURNS * t;
      orbs.forEach(({ view, colors }, i) => {
        const angle = turned + i * Math.PI;
        view.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius);
        kit.particles.emit({
          x: hand.x + view.x,
          y: hand.y + view.y,
          count: 1,
          color: colors,
          speed: [5, 25],
          life: [160, 300],
          size: [0.5, 1],
          shrink: true,
        });
      });
      return;
    }
    if (!fused.visible) {
      fused.visible = true;
      for (const { view } of orbs) view.visible = false;
      kit.ring(hand, vfx.accent, 26, 260);
      kit.particles.emit({
        ...hand,
        count: 14,
        color: orbs.flatMap((orb) => orb.colors),
        speed: [60, 170],
        life: [200, 380],
        size: [0.5, 1.1],
        shrink: true,
      });
    }
    fused.scale.set(0.4 + 0.6 * easeOutCubic((v - MEET) / (1 - MEET)));
  });
  group.destroy({ children: true });
}
