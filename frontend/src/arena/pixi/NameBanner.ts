// A jutsu's name on a dark strip at the top of the arena. It slides in from the caster's side, stays long
// enough to read and fades. What it says comes from ../banner.ts.
import { Container, Graphics, Text } from "pixi.js";
import type { Banner } from "../banner";
import type { EffectSide } from "../effects";
import { easeOutCubic, type Tweens } from "../tween";

const SLIDE_IN_MS = 180;
const HOLD_MS = 800;
const FADE_MS = 260;
/** How far it slides. */
const SLIDE_PX = 70;
/** The strip's slanted ends. */
const SLANT = 12;
const PADDING = 26;

const FONT = "system-ui, sans-serif";

export class NameBanner {
  private current: Container | null = null;

  /** `x`, `y`: the middle of the banner. */
  constructor(
    private readonly layer: Container,
    private readonly tweens: Tweens,
    private readonly x: number,
    private readonly y: number,
  ) {}

  /** Show a banner. One at a time: a new one replaces the one before. */
  async show(banner: Banner, from: EffectSide): Promise<void> {
    this.current?.destroy({ children: true });
    const view = drawBanner(banner);
    this.current = view;
    this.layer.addChild(view);
    const start = this.x + (from === "me" ? -SLIDE_PX : SLIDE_PX);
    view.position.set(start, this.y);
    view.alpha = 0;

    await this.tweens.add(
      SLIDE_IN_MS,
      (v) => {
        if (view.destroyed) return;
        view.x = start + (this.x - start) * v;
        view.alpha = v;
      },
      easeOutCubic,
    );
    await this.tweens.add(HOLD_MS, () => {});
    await this.tweens.add(FADE_MS, (v) => {
      if (!view.destroyed) view.alpha = 1 - v;
    });
    if (view.destroyed) return;
    view.destroy({ children: true });
    this.current = null;
  }
}

function drawBanner({ title, subtitle, color, small }: Banner): Container {
  const view = new Container();
  const name = new Text({
    text: title,
    style: { fill: small ? color : 0xf2ebe3, fontSize: small ? 14 : 19, fontWeight: "800", fontFamily: FONT },
  });
  name.anchor.set(0.5);
  const english = new Text({
    text: subtitle,
    style: { fill: color, fontSize: 13, fontWeight: "600", fontFamily: FONT },
  });
  english.anchor.set(0.5);
  if (subtitle) {
    name.y = -7;
    english.y = 10;
  }

  const w = Math.max(name.width, english.width) / 2 + PADDING;
  const h = small ? 11 : 19;
  const strip = new Graphics().poly([-w + SLANT, -h, w, -h, w - SLANT, h, -w, h]).fill({ color: 0x1a1219, alpha: 0.8 });
  if (!small) strip.poly([-w + 2, h - 2, w - SLANT + 1, h - 2, w - SLANT, h, -w, h]).fill(color);
  view.addChild(strip, name, english);
  return view;
}
