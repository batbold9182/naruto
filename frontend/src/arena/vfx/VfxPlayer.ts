// Plays a jutsu's visuals: the motion (from MOTIONS in ./motions) when it's cast, and the impact (from
// IMPACTS in ./impacts) when the server says it hit. Driven entirely by a VfxDef from the registry.
import { HIT_DELAY_MS } from "@naruto/shared";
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
   * Play a cast. Attacks charge first, for as long as it takes to reach the target HIT_DELAY_MS after the
   * cast. Reaching it shows nothing by itself: the server decides if it hit (then the scene calls `impact`).
   */
  async cast(vfx: VfxDef, caster: Fighter, target: Fighter): Promise<void> {
    const motion = MOTIONS[vfx.motion];
    if (motion.contactMs) await this.kit.charge(vfx, caster, HIT_DELAY_MS - motion.contactMs(vfx));
    await motion.run(this.kit, vfx, caster, target);
    if (motion.contactMs && vfx.harmless) this.impact(vfx, target);
  }

  /** The attack connected: play its impact on the target. */
  impact(vfx: VfxDef, target: Fighter): void {
    IMPACTS[vfx.impact](this.kit, vfx, target.center());
  }
}
