// One fighter on the arena: a PNG sprite per state (idle/cast/hurt/ko) or a placeholder drawing,
// plus the shared motions every character gets: idle bob, attack lunge, hurt shake, KO fall.
import { Container, Sprite, type Graphics, type Texture } from "pixi.js";
import type { SpriteState } from "../sprites";
import { easeInQuad, easeOutCubic, pingPong, type Ease, type Tweens } from "../tween";
import type { FighterTextures } from "./textures";

export interface FighterOptions {
  x: number;
  groundY: number;
  /** 1 = facing right (left side), -1 = facing left (mirrored, right side). */
  facing: 1 | -1;
  /** On-screen height in scene pixels; PNGs are scaled to it. */
  height: number;
  placeholder: Graphics;
  tweens: Tweens;
}

const HURT_TINT = 0xff7a7a;

export class Fighter {
  readonly view = new Container();
  /** Holds the art; bob and shake move this, lunge/knockback move `view`. */
  private readonly body = new Container();
  private sprite: Sprite | null = null;
  private textures: FighterTextures = {};
  private state: SpriteState = "idle";
  private knockedOut = false;
  // Horizontal offsets from the resting x. Each motion owns one, so a hurt knockback during a rush
  // (or a lunge) adds up instead of two tweens fighting over view.x. `placeX` applies the sum.
  private lungeX = 0;
  private knockX = 0;
  private dashX = 0;

  constructor(private readonly opts: FighterOptions) {
    this.view.position.set(opts.x, opts.groundY);
    this.body.scale.x = opts.facing;
    this.body.addChild(opts.placeholder);
    this.view.addChild(this.body);
  }

  get facing(): 1 | -1 {
    return this.opts.facing;
  }

  /** Where projectiles start (follows the fighter while they lunge or rush). */
  handPoint(): { x: number; y: number } {
    const hand = this.handOffset();
    return { x: this.view.x + hand.x, y: this.opts.groundY + hand.y };
  }

  /** Where projectiles land (follows the fighter while they're knocked back or rushing). */
  center(): { x: number; y: number } {
    return { x: this.view.x, y: this.opts.groundY - this.opts.height * 0.4 };
  }

  /** Put `fx` in this fighter's hand; it moves with them. Returns a function that removes it. */
  hold(fx: Container): () => void {
    const hand = this.handOffset();
    fx.position.set(hand.x, hand.y);
    this.view.addChild(fx);
    return () => {
      if (!fx.destroyed) fx.destroy({ children: true });
    };
  }

  /**
   * Run to `offset` px from the resting x (0 = back home) over `durationMs`. `onFrame` runs every frame
   * (trails). Shows the cast pose while away from home.
   */
  async dash(offset: number, durationMs: number, ease: Ease, onFrame?: () => void): Promise<void> {
    const start = this.dashX;
    if (!this.knockedOut) this.show(offset === 0 ? "idle" : "cast");
    await this.opts.tweens.add(
      durationMs,
      (v) => {
        this.dashX = start + (offset - start) * v;
        this.placeX();
        onFrame?.();
      },
      ease,
    );
  }

  /** Hand position relative to the feet (view origin). */
  private handOffset(): { x: number; y: number } {
    return { x: this.opts.facing * 40, y: -this.opts.height * 0.56 };
  }

  private placeX(): void {
    this.view.x = this.opts.x + this.lungeX + this.knockX + this.dashX;
  }

  /** Resting x position on the ground. */
  get x(): number {
    return this.opts.x;
  }

  get groundY(): number {
    return this.opts.groundY;
  }

  /** Briefly fade out and back in (Substitution's swap). */
  async blink(durationMs = 600): Promise<void> {
    if (this.knockedOut) return;
    await this.opts.tweens.add(durationMs, (v) => (this.view.alpha = 0.25 + 0.75 * Math.abs(1 - 2 * v)));
    if (!this.knockedOut) this.view.alpha = 1;
  }

  /** Swap the placeholder for PNG art (no-op if there's no idle image). */
  setTextures(textures: FighterTextures): void {
    if (!textures.idle) return;
    this.textures = textures;
    const sprite = new Sprite(textures.idle);
    sprite.anchor.set(0.5, 1);
    this.fitHeight(sprite, textures.idle);
    this.body.removeChildren();
    this.body.addChild(sprite);
    this.sprite = sprite;
    this.show(this.state);
  }

  /** Call every frame: idle breathing. */
  update(timeMs: number): void {
    if (this.knockedOut) return;
    this.body.y = Math.sin(timeMs / 450) * 2;
  }

  /** Take the cast pose (while an attack charges); `attack` or `dash` ends it. */
  brace(): void {
    if (!this.knockedOut) this.show("cast");
  }

  async attack(): Promise<void> {
    if (this.knockedOut) return;
    this.show("cast");
    await this.opts.tweens.add(
      320,
      (v) => {
        this.lungeX = this.opts.facing * 22 * v;
        this.placeX();
      },
      pingPong,
    );
    if (!this.knockedOut && this.dashX === 0) this.show("idle");
  }

  async hurt(): Promise<void> {
    if (this.knockedOut) return;
    this.show("hurt");
    this.setTint(HURT_TINT);
    await this.opts.tweens.add(360, (v) => {
      const shake = Math.sin(v * Math.PI * 8) * 5 * (1 - v);
      this.body.x = shake;
      this.knockX = -this.opts.facing * 14 * pingPong(v);
      this.placeX();
    });
    this.body.x = 0;
    this.setTint(0xffffff);
    if (!this.knockedOut) this.show("idle");
  }

  async ko(): Promise<void> {
    if (this.knockedOut) return;
    this.knockedOut = true;
    this.show("ko");
    this.body.y = 0;
    const fallTo = -this.opts.facing * 1.45; // fall backwards
    await this.opts.tweens.add(
      520,
      (v) => {
        this.body.rotation = fallTo * v;
        this.view.alpha = 1 - 0.35 * v;
      },
      easeInQuad,
    );
  }

  /** See-through while ready to dodge (Substitution). Uses `body`, so it doesn't fight with `blink`. */
  setGhostly(on: boolean): void {
    this.body.alpha = on ? 0.5 : 1;
  }

  /** A still copy of this fighter, standing at their resting place (not added to the scene). */
  copy(): Container {
    const copy = this.sprite ? new Sprite(this.sprite.texture) : null;
    const ghost = new Container();
    if (copy && this.sprite) {
      copy.anchor.set(0.5, 1);
      copy.scale.copyFrom(this.sprite.scale);
      ghost.addChild(copy);
    } else {
      const outline = this.body.children[0];
      if (outline) ghost.addChild((outline as Graphics).clone());
    }
    ghost.scale.x = this.opts.facing;
    ghost.position.set(this.opts.x, this.opts.groundY);
    return ghost;
  }

  /** A see-through copy that slides out and fades (Shadow Clone). */
  async ghost(parent: Container): Promise<void> {
    const ghost = this.copy();
    parent.addChild(ghost);
    await this.opts.tweens.add(
      1000,
      (v) => {
        ghost.x = this.opts.x + this.opts.facing * 56 * Math.min(1, v * 3);
        ghost.alpha = 0.6 * (1 - v);
      },
      easeOutCubic,
    );
    ghost.destroy({ children: true });
  }

  private show(state: SpriteState): void {
    this.state = state;
    if (!this.sprite) return;
    const texture = this.textures[state] ?? this.textures.idle;
    if (texture && this.sprite.texture !== texture) {
      this.sprite.texture = texture;
      this.fitHeight(this.sprite, texture);
    }
  }

  private fitHeight(sprite: Sprite, texture: Texture): void {
    const s = this.opts.height / texture.height;
    sprite.scale.set(s, s);
  }

  private setTint(color: number): void {
    if (this.sprite) this.sprite.tint = color;
    else for (const child of this.body.children) (child as Graphics).tint = color;
  }
}
