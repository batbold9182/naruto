// One fighter on the arena: a PNG sprite per state (idle/cast/hurt/ko/run/jump) or a placeholder drawing,
// plus the shared motions every character gets: idle bob, attack lunge, hurt shake, KO fall.
import { Container, Sprite, type Graphics, type Texture } from "pixi.js";
import type { SpriteState } from "../sprites";
import { easeInQuad, pingPong, type Ease, type Tweens } from "../tween";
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
/** Art that's already lying down drops this far onto the ground. */
const KO_DROP = 30;
/** A standing image tips over backwards by this angle, raised so half its body doesn't sink into the ground. */
const KO_TILT = 1.45;
const KO_LIFT = 20;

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
  /** The effect in this fighter's hand. */
  private held: Container | null = null;
  /** While dashing: toward the target ("out") or back ("home", turned around). */
  private running: "out" | "home" | null = null;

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

  /** Their eyes and mouth (eye jutsus, breathing fire). */
  facePoint(): { x: number; y: number } {
    const { facing, height, groundY } = this.opts;
    return { x: this.view.x + facing * height * 0.13, y: groundY - height * 0.66 };
  }

  /** Put `fx` in this fighter's hand; it moves with them. Returns a function that removes it. */
  hold(fx: Container): () => void {
    this.held = fx;
    this.placeHeld();
    this.view.addChild(fx);
    return () => {
      if (this.held === fx) this.held = null;
      if (!fx.destroyed) fx.destroy({ children: true });
    };
  }

  /**
   * Run to `offset` px from the resting x (0 = back home) over `durationMs`. `onFrame` runs every frame
   * (trails). Runs home turned around.
   */
  async dash(offset: number, durationMs: number, ease: Ease, onFrame?: () => void): Promise<void> {
    const start = this.dashX;
    const direction = offset === 0 ? "home" : "out";
    this.running = direction;
    this.rest();
    await this.opts.tweens.add(
      durationMs,
      (v) => {
        this.dashX = start + (offset - start) * v;
        this.placeX();
        onFrame?.();
      },
      ease,
    );
    if (this.running !== direction) return; // the next dash has already started
    this.running = null;
    // Home again, unless another pose took over on the way.
    if (direction === "home" && this.state === "run") this.rest();
  }

  /** Jump in an arc, `height` px up, landing `offset` px from the resting x. Ends in the jump pose, unless it lands at home. */
  async leap(offset: number, height: number, durationMs: number, onFrame?: () => void): Promise<void> {
    const start = this.dashX;
    this.pose("jump");
    await this.opts.tweens.add(durationMs, (v) => {
      this.dashX = start + (offset - start) * v;
      this.view.y = this.opts.groundY - height * Math.sin(Math.PI * v);
      this.placeX();
      onFrame?.();
    });
    if (offset === 0 && this.state === "jump") this.rest();
  }

  /** Whirl around `turns` times on the spot, in the jump pose (a spinning kick). */
  async spin(turns: number, durationMs: number): Promise<void> {
    this.pose("jump");
    await this.opts.tweens.add(durationMs, (v) => {
      // Any other pose (hit, knocked out) stops the whirl.
      if (this.state === "jump") this.body.scale.x = this.opts.facing * Math.cos(2 * Math.PI * turns * v);
    });
  }

  /** Hand position relative to the feet (view origin). */
  private handOffset(): { x: number; y: number } {
    const { facing, height } = this.opts;
    // Running, the front fist is lower and further forward.
    if (this.state === "run" && this.has("run")) return { x: facing * height * 0.38, y: -height * 0.4 };
    // Hands together at the chest, or the placeholder's raised arm.
    if (this.has("cast")) return { x: facing * height * 0.25, y: -height * 0.43 };
    return { x: facing * 40, y: -height * 0.56 };
  }

  private placeHeld(): void {
    const hand = this.handOffset();
    this.held?.position.set(hand.x, hand.y);
  }

  /** Whether there's a real image for `state` (missing ones fall back to idle). */
  private has(state: SpriteState): boolean {
    const texture = this.textures[state];
    return texture !== undefined && texture !== this.textures.idle;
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
    this.pose("cast");
  }

  /** End the pose `brace` started. */
  relax(): void {
    if (this.state === "cast") this.rest();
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
    if (this.dashX === 0) this.rest();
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
    this.rest();
  }

  async ko(): Promise<void> {
    if (this.knockedOut) return;
    this.knockedOut = true;
    this.show("ko");
    const lyingArt = this.has("ko");
    await this.opts.tweens.add(
      lyingArt ? 300 : 520,
      (v) => {
        if (lyingArt) {
          this.body.y = -KO_DROP * (1 - v);
        } else {
          this.body.y = -KO_LIFT * v;
          this.body.rotation = -this.opts.facing * KO_TILT * v;
        }
        this.view.alpha = 1 - 0.35 * v;
      },
      easeInQuad,
    );
  }

  /** See-through while ready to dodge (Substitution). Uses `body`, so it doesn't fight with `blink`. */
  setGhostly(on: boolean): void {
    this.body.alpha = on ? 0.5 : 1;
  }

  /** A still copy of this fighter at their resting place (not added to the scene), in `state` or their current pose. */
  copy(state?: SpriteState): Container {
    const texture = (state && this.textures[state]) ?? this.sprite?.texture;
    const copy = this.sprite && texture ? new Sprite(texture) : null;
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

  /** Show a pose, unless knocked out. */
  private pose(state: SpriteState): void {
    if (!this.knockedOut) this.show(state);
  }

  /** The pose between actions: running during a dash, else idle. */
  private rest(): void {
    this.pose(this.running ? "run" : "idle");
  }

  private show(state: SpriteState): void {
    this.state = state;
    const turned = state === "run" && this.running === "home";
    this.body.scale.x = turned ? -this.opts.facing : this.opts.facing;
    this.placeHeld();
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
