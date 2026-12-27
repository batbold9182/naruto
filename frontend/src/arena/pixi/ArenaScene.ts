// The PixiJS battle scene (680×280 scene units, scaled to fit). Plain class — React only mounts and
// destroys it; store changes come in through playEffect / setOpponentHp / setPlayerHp.
//
// Intro: a 3-2-1 countdown plays over the empty backdrop while all art loads (art-private → art →
// placeholder). Fighters appear only once their art is known, then "Start!" and `onStart` fires.
import { CHARACTER_BY_ID, FUSED_JUTSUS, jutsusFor, type Sign } from "@naruto/shared";
import { Application, Container, Graphics, Sprite, Text, type Texture } from "pixi.js";
import { bannerFor } from "../banner";
import { hitPopupText, type ArenaEffect, type HitEffect } from "../effects";
import { Tweens, easeOutCubic, linear } from "../tween";
import { randomBackground } from "../sprites";
import { resolveVfx } from "../vfx/registry";
import { Fighter } from "./Fighter";
import { NameBanner } from "./NameBanner";
import { Particles } from "./Particles";
import { SignBubbles, type RowEnd } from "./SignBubbles";
import { drawBackdrop, drawDummy, drawNinja, paletteFor } from "./placeholders";
import { loadBackgroundTexture, loadFighterTextures, loadFxTextures, type FighterTextures } from "./textures";
import { VfxPlayer } from "../vfx/VfxPlayer";

export const SCENE_WIDTH = 680;
export const SCENE_HEIGHT = 280;
const GROUND_Y = 232;
const FIGHTER_HEIGHT = 150;
/** Max live particles (keeps rendering light for webcam recognition later). */
const MAX_PARTICLES = 300;
/** The jutsu name banner sits above the fighters and their sign bubbles. */
const BANNER_Y = 24;
/** Big hits (power ≥ this) shake harder. */
const BIG_HIT = 60;

/** Keeps text in the arena readable on bright backgrounds. */
const LABEL_OUTLINE = { color: 0x1a1219, width: 4, join: "round" } as const;

/** Countdown steps, one per second; art loads meanwhile. */
export const COUNTDOWN = ["3", "2", "1"] as const;
const COUNTDOWN_STEP_MS = 1000;
/** If art is still loading after the countdown, wait at most this long before using placeholders. */
const ART_WAIT_LIMIT_MS = 5000;

type Side = "me" | "opponent";

/** Burning fighters (Amaterasu) give off black flames with a purple glow, a few every FLAME_EVERY_MS. */
const FLAME_COLORS = [0x1a1020, 0x5a1a9a, 0x9a30ff, 0xc77dff] as const;
const FLAME_EVERY_MS = 70;

export interface ArenaSceneOptions {
  /** Character id for the player's art (null = placeholder ninja). */
  playerCharacterId: string | null;
  /** Art id for the opponent: a character id, or "dummy". */
  opponentArtId: string;
  opponentName: string;
  opponentIsDummy: boolean;
  /** Background name; a random one if left out. */
  background?: string;
  /** Called once, when the countdown ends and the fight should start. */
  onStart?: () => void;
}

interface LoadedArt {
  background: Texture | null;
  player: FighterTextures;
  opponent: FighterTextures;
  /** Optional effect PNGs by art key. */
  fx: Map<string, Texture>;
}

/** Honor the OS "reduce motion" setting: no shake/flash, fewer particles. */
const reducedMotion = (): boolean =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export class ArenaScene {
  private readonly tweens = new Tweens();
  /** Everything that shakes (backdrop, fighters, effects, HP bar); the overlay (countdown, flash) stays still. */
  private readonly world = new Container();
  private readonly bg = new Container();
  /** Effects behind the fighters (Tsukuyomi's moon). */
  private readonly behind = new Container();
  private readonly fighters = new Container();
  private readonly fx = new Container();
  private readonly ui = new Container();
  private readonly overlay = new Container();
  private player: Fighter | null = null;
  private opponent: Fighter | null = null;
  private signRows: Record<Side, SignBubbles> | null = null;
  private readonly hpBar = new Graphics();
  private readonly hpText: Text;
  private pendingOpponentHp: { hp: number; maxHp: number } | null = null;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly particles: Particles;
  private readonly vfx: VfxPlayer;
  private readonly banner: NameBanner;
  private readonly calm = reducedMotion();
  private destroyed = false;
  private readonly burning: Record<Side, boolean> = { me: false, opponent: false };
  private flameClock = 0;

  private constructor(
    private readonly app: Application,
    private readonly opts: ArenaSceneOptions,
  ) {
    this.world.addChild(this.bg, this.behind, this.fighters, this.fx, this.ui);
    app.stage.addChild(this.world, this.overlay);

    this.particles = new Particles(app.renderer, MAX_PARTICLES, this.calm ? 0.35 : 1);
    this.fx.addChild(this.particles.view);
    this.vfx = new VfxPlayer({
      layer: this.fx,
      behind: this.behind,
      tweens: this.tweens,
      particles: this.particles,
      shake: (px, ms) => this.shake(px, ms),
      flash: (color) => this.flash(color),
      calm: this.calm,
    });

    this.banner = new NameBanner(this.overlay, this.tweens, SCENE_WIDTH / 2, BANNER_Y);

    const name = new Text({
      text: opts.opponentName,
      style: {
        fill: 0xf2ebe3,
        fontSize: 14,
        fontWeight: "600",
        fontFamily: "system-ui, sans-serif",
        stroke: LABEL_OUTLINE,
      },
    });
    name.anchor.set(0.5, 1);
    name.position.set(540, 80);
    this.hpText = new Text({
      text: "",
      style: { fill: 0xf2ebe3, fontSize: 11, fontFamily: "system-ui, sans-serif", stroke: LABEL_OUTLINE },
    });
    this.hpText.anchor.set(0.5, 0);
    this.hpText.position.set(540, 100);
    this.ui.addChild(name, this.hpBar, this.hpText);
    this.ui.visible = false; // shown together with the fighters

    app.ticker.add((ticker) => {
      this.tweens.update(ticker.deltaMS);
      this.particles.update(ticker.deltaMS);
      const now = performance.now();
      this.player?.update(now);
      this.opponent?.update(now);
      this.emitFlames(ticker.deltaMS);
    });

    void this.runIntro();
  }

  /** Creates the Pixi app inside `host` (async: Pixi 8 initialises the renderer asynchronously). */
  static async create(host: HTMLElement, opts: ArenaSceneOptions): Promise<ArenaScene> {
    const app = new Application();
    await app.init({
      width: SCENE_WIDTH,
      height: SCENE_HEIGHT,
      background: 0x2b1e2f,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });
    app.canvas.style.width = "100%";
    app.canvas.style.height = "auto";
    app.canvas.style.display = "block";
    host.appendChild(app.canvas);
    return new ArenaScene(app, opts);
  }

  setOpponentHp(hp: number, maxHp: number): void {
    if (!this.opponent) {
      this.pendingOpponentHp = { hp, maxHp };
      return;
    }
    const ratio = maxHp > 0 ? Math.max(0, hp) / maxHp : 0;
    this.hpBar.clear();
    this.hpBar.roundRect(480, 86, 120, 10, 5).fill(0x1a1219);
    if (ratio > 0) this.hpBar.roundRect(480, 86, 120 * ratio, 10, 5).fill(0xe5533d);
    this.hpText.text = `${Math.max(0, hp)} / ${maxHp}`;
    if (hp <= 0 && maxHp > 0) void this.opponent.ko();
  }

  /** Show or stop the flames on a burning fighter (the server's `burning` flag). */
  setBurning(side: Side, on: boolean): void {
    this.burning[side] = on;
  }

  /** Show the guards that are up on a fighter (the server's `guards`, as jutsu ids). */
  setGuards(side: Side, jutsuIds: readonly string[]): void {
    const fighter = side === "me" ? this.player : this.opponent;
    if (!this.destroyed && fighter) this.vfx.showGuards(fighter, jutsuIds);
  }

  private emitFlames(deltaMs: number): void {
    this.flameClock += deltaMs;
    const every = this.calm ? FLAME_EVERY_MS * 2 : FLAME_EVERY_MS;
    if (this.flameClock < every) return;
    this.flameClock = 0;
    for (const side of ["me", "opponent"] as const) {
      const fighter = side === "me" ? this.player : this.opponent;
      if (!this.burning[side] || !fighter) continue;
      const c = fighter.center();
      this.particles.emit({
        x: c.x + (Math.random() - 0.5) * 44,
        y: c.y - 10 + Math.random() * 60,
        count: 6,
        color: FLAME_COLORS,
        speed: [20, 60],
        angle: [-Math.PI * 0.65, -Math.PI * 0.35], // mostly up
        life: [350, 650],
        size: [1.4, 2.8],
        gravity: -90, // rises like flame
        shrink: true,
      });
    }
  }

  /** The player's HP (the bar lives in the side panel); falls over at 0. */
  setPlayerHp(hp: number, maxHp: number): void {
    if (hp <= 0 && maxHp > 0) void this.player?.ko();
  }

  /** The signs `side` has woven so far; when the row empties it releases (cast) or fades (timed out). */
  setSigns(side: Side, signs: readonly Sign[], end: RowEnd = "fade"): void {
    if (!this.destroyed) this.signRows?.[side].set(signs, end);
  }

  /** Show a completed sequence and release it (the player's final sign never reaches `sequence`). */
  releaseSigns(side: Side, signs: readonly Sign[]): void {
    if (!this.destroyed) this.signRows?.[side].flashAndRelease(signs);
  }

  /** Animate a cast, or the hit it lands later (nothing can be cast during the countdown). */
  playEffect(effect: ArenaEffect): void {
    if (this.destroyed || !this.player || !this.opponent) return;
    const caster = effect.from === "me" ? this.player : this.opponent;
    const target = effect.from === "me" ? this.opponent : this.player;

    const vfx = resolveVfx(effect.jutsuId);
    if (effect.kind === "cast") {
      void this.vfx.cast(vfx, caster, target, effect.fusedFrom);
      const banner = this.calm ? null : bannerFor(effect.jutsuId);
      if (banner) void this.banner.show(banner, effect.from);
      return;
    }
    void this.hitPopup(effect, target.center());
    if (effect.dodged) {
      this.vfx.dodge(target);
      return;
    }
    const blocked = effect.damage === 0;
    if (!blocked) void target.hurt();
    this.shake(vfx.shake * (effect.damage >= BIG_HIT ? 1.5 : 1), 260);
    this.vfx.impact(vfx, target, blocked);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.tweens.clear();
    this.particles.destroy();
    this.app.destroy(true, { children: true });
  }

  // ---- intro ----

  /** 3 → 2 → 1 while art loads, then reveal the fighters and "Start!". */
  private async runIntro(): Promise<void> {
    const art = this.loadArt();
    for (const step of COUNTDOWN) {
      void this.flashText(step, 0xf2ebe3, COUNTDOWN_STEP_MS);
      await this.sleep(COUNTDOWN_STEP_MS);
      if (this.destroyed) return;
    }

    let loaded = await Promise.race([art, this.sleep(0).then(() => null)]);
    if (!loaded) {
      const waiting = this.makeLabel("Loading…", 0xa89a8c, 24);
      loaded = await Promise.race([art, this.sleep(ART_WAIT_LIMIT_MS).then(() => null)]);
      waiting.destroy();
    }
    if (this.destroyed) return;

    this.reveal(loaded ?? { background: null, player: {}, opponent: {}, fx: new Map() });
    void this.flashText("Start!", 0xf07a1a, 800);
    this.opts.onStart?.();
  }

  private async loadArt(): Promise<LoadedArt> {
    const { playerCharacterId, opponentArtId, background: name } = this.opts;
    const [background, player, opponent, fx] = await Promise.all([
      loadBackgroundTexture(name ?? randomBackground()),
      playerCharacterId ? loadFighterTextures(playerCharacterId) : Promise.resolve({}),
      loadFighterTextures(opponentArtId),
      loadFxTextures(this.possibleArtKeys()),
    ]);
    return { background, player, opponent, fx };
  }

  /** Effect art keys for everything either fighter could cast (incl. fusions) — preloaded with the countdown. */
  private possibleArtKeys(): string[] {
    const ids = [this.opts.playerCharacterId, this.opts.opponentArtId];
    const jutsus = ids.flatMap((id) => {
      const character = id ? CHARACTER_BY_ID.get(id) : undefined;
      return character ? jutsusFor(character) : [];
    });
    return [...jutsus, ...FUSED_JUTSUS].map((j) => resolveVfx(j.id).artKey);
  }

  /** Build the scene with whatever art was found (placeholders for the rest). */
  private reveal(art: LoadedArt): void {
    const { opts } = this;
    this.vfx.setTextures(art.fx);
    if (art.background) {
      const sprite = new Sprite(art.background);
      sprite.width = SCENE_WIDTH;
      sprite.height = SCENE_HEIGHT;
      this.bg.addChild(sprite);
    } else {
      this.bg.addChild(drawBackdrop());
    }

    this.player = new Fighter({
      x: 130,
      groundY: GROUND_Y,
      facing: 1,
      height: FIGHTER_HEIGHT,
      placeholder: drawNinja(paletteFor(opts.playerCharacterId)),
      tweens: this.tweens,
    });
    this.opponent = new Fighter({
      x: 540,
      groundY: GROUND_Y,
      facing: -1,
      height: opts.opponentIsDummy ? 120 : FIGHTER_HEIGHT,
      placeholder: opts.opponentIsDummy ? drawDummy() : drawNinja(paletteFor(opts.opponentArtId)),
      tweens: this.tweens,
    });
    const bubbles = (x: number, y: number, color: number) =>
      new SignBubbles({
        layer: this.ui,
        tweens: this.tweens,
        x,
        y,
        minX: 8,
        maxX: SCENE_WIDTH - 8,
        color,
        calm: this.calm,
      });
    this.signRows = {
      me: bubbles(130, GROUND_Y - FIGHTER_HEIGHT - 18, 0x6fb3ff),
      opponent: bubbles(540, 52, 0xe5533d), // above the opponent's name + HP bar
    };
    this.player.setTextures(art.player);
    this.opponent.setTextures(art.opponent);
    this.fighters.addChild(this.player.view, this.opponent.view);

    this.ui.visible = true;
    const pending = this.pendingOpponentHp;
    if (pending) this.setOpponentHp(pending.hp, pending.maxHp);
  }

  /** Big centered text that pops in and fades over `durationMs`. */
  private async flashText(text: string, color: number, durationMs: number): Promise<void> {
    const label = this.makeLabel(text, color, 72);
    await this.tweens.add(
      durationMs,
      (v) => {
        label.scale.set(1.4 - 0.4 * easeOutCubic(Math.min(1, v * 3)));
        label.alpha = v < 0.7 ? 1 : 1 - (v - 0.7) / 0.3;
      },
      linear,
    );
    label.destroy();
  }

  private makeLabel(text: string, color: number, fontSize: number): Text {
    const label = new Text({
      text,
      style: {
        fill: color,
        fontSize,
        fontWeight: "800",
        fontFamily: "system-ui, sans-serif",
        stroke: { color: 0x1a1219, width: 6 },
      },
    });
    label.anchor.set(0.5);
    label.position.set(SCENE_WIDTH / 2, SCENE_HEIGHT / 2 - 10);
    this.overlay.addChild(label);
    return label;
  }

  /** Wall-clock wait (keeps the countdown at 3 s even if frames are slow); cleared on destroy. */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const t = setTimeout(() => {
        this.timers.delete(t);
        resolve();
      }, ms);
      this.timers.add(t);
    });
  }

  // ---- effects ----

  /** Shake the world (not the countdown overlay). Skipped for reduced motion. */
  private async shake(px: number, durationMs: number): Promise<void> {
    if (this.calm || px <= 0) return;
    await this.tweens.add(durationMs, (v) => {
      const strength = px * (1 - v);
      this.world.position.set((Math.random() - 0.5) * 2 * strength, (Math.random() - 0.5) * 2 * strength);
    });
    this.world.position.set(0, 0);
  }

  /** A quick full-scene color flash (lightning). Skipped for reduced motion. */
  private async flash(color: number): Promise<void> {
    if (this.calm) return;
    const flash = new Graphics().rect(0, 0, SCENE_WIDTH, SCENE_HEIGHT).fill(color);
    flash.alpha = 0.35;
    this.overlay.addChild(flash);
    await this.tweens.add(180, (v) => (flash.alpha = 0.35 * (1 - v)), easeOutCubic);
    flash.destroy();
  }

  private async hitPopup(effect: HitEffect, at: { x: number; y: number }): Promise<void> {
    const text = new Text({
      text: hitPopupText(effect),
      style: {
        fill: 0xfce3a8,
        fontSize: 22,
        fontWeight: "700",
        fontFamily: "system-ui, sans-serif",
        stroke: LABEL_OUTLINE,
      },
    });
    text.anchor.set(0, 0.5);
    text.position.set(Math.min(at.x + 34, SCENE_WIDTH - text.width - 6), at.y - 10); // never past the right edge
    this.ui.addChild(text);
    await this.tweens.add(
      750,
      (v) => {
        text.y = at.y - 10 - 36 * v;
        text.alpha = 1 - v;
      },
      linear,
    );
    text.destroy();
  }
}
