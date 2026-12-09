// Plays one cast's visuals: the motion (from MOTIONS in ./motions), then, for attacks, the hit and the
// impact (from IMPACTS in ./impacts). Driven entirely by a VfxDef from the registry; the scene decides
// what a hit does to HP.
import type { Texture } from "pixi.js";
import type { Fighter } from "../pixi/Fighter";
import type { VfxContext } from "./context";
import { IMPACTS } from "./impacts";
import { MOTIONS } from "./motions";
import { createMotionKit, type MotionKit } from "./motions/kit";
import type { VfxDef } from "./registry";

export class VfxPlayer {
  private textures = new Map<string, Texture>();
  private readonly kit: MotionKit;

  constructor(ctx: VfxContext) {
    this.kit = createMotionKit(ctx, (artKey) => this.textures.get(artKey));
  }

  setTextures(textures: Map<string, Texture>): void {
    this.textures = textures;
  }

  /**
   * Play a cast. For attacks, `onHit` runs the moment it lands (the scene applies hurt, popup and shake),
   * right before the impact visuals.
   */
  async play(vfx: VfxDef, caster: Fighter, target: Fighter, onHit: () => void): Promise<void> {
    const motion = MOTIONS[vfx.motion];
    await motion.run(this.kit, vfx, caster, target);
    if (!motion.hits) return;
    onHit();
    IMPACTS[vfx.impact](this.kit, vfx, target.center());
  }
}
