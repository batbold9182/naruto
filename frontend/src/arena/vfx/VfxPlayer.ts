// Plays a jutsu's visuals: the motion (from MOTIONS in ./motions) when it's cast, and the impact (from
// IMPACTS in ./impacts) when the server says it hit. Driven entirely by a VfxDef from the registry.
import { HIT_DELAY_MS } from "@naruto/shared";
import type { Texture } from "pixi.js";
import type { Fighter } from "../pixi/Fighter";
import type { VfxContext } from "./context";
import { GUARD_GAP, GUARD_LOOKS, playDodge } from "./guards";
import { IMPACTS } from "./impacts";
import { MOTIONS } from "./motions";
import { createMotionKit, type MotionKit } from "./motions/kit";
import { merge } from "./motions/merge";
import { resolveVfx, type VfxDef } from "./registry";

export class VfxPlayer {
  private textures = new Map<string, Texture>();
  private readonly kit: MotionKit;
  /** Guards on screen: per fighter, how to take each one (by jutsu id) away. */
  private readonly guards = new Map<Fighter, Map<string, () => void>>();

  constructor(ctx: VfxContext) {
    this.kit = createMotionKit(ctx, (artKey) => this.textures.get(artKey));
  }

  setTextures(textures: Map<string, Texture>): void {
    this.textures = textures;
  }

  /**
   * Play a cast. Attacks charge first, for as long as it takes to reach the target HIT_DELAY_MS after the
   * cast. Reaching it shows nothing by itself: the server decides if it hit (then the scene calls `impact`).
   * `fusedFrom` (jutsu ids): the charge shows their two elements merging.
   */
  async cast(vfx: VfxDef, caster: Fighter, target: Fighter, fusedFrom?: readonly [string, string]): Promise<void> {
    const motion = MOTIONS[vfx.motion];
    if (motion.contactMs) {
      const ms = HIT_DELAY_MS - motion.contactMs(vfx);
      if (fusedFrom) {
        const [a, b] = fusedFrom;
        await merge(this.kit, vfx, [resolveVfx(a).element, resolveVfx(b).element], caster, ms);
      } else {
        await (motion.charge ? motion.charge(this.kit, vfx, caster, ms) : this.kit.charge(vfx, caster, ms));
      }
    }
    await motion.run(this.kit, vfx, caster, target);
    if (motion.contactMs && vfx.harmless) this.impact(vfx, target);
  }

  /** The attack connected: play its impact on the target, or on the guard in front of them if it was blocked. */
  impact(vfx: VfxDef, target: Fighter, blocked = false): void {
    const { x, y } = target.center();
    IMPACTS[vfx.impact](this.kit, vfx, { x: blocked ? x + target.facing * GUARD_GAP : x, y });
  }

  /** The target dodged with Substitution. */
  dodge(target: Fighter): void {
    playDodge(this.kit, target);
  }

  /** Show exactly these guards (jutsu ids) on `fighter`: new ones go up, missing ones go away. */
  showGuards(fighter: Fighter, jutsuIds: readonly string[]): void {
    const shown = this.guards.get(fighter) ?? new Map<string, () => void>();
    this.guards.set(fighter, shown);
    for (const [id, remove] of shown) {
      if (jutsuIds.includes(id)) continue;
      remove();
      shown.delete(id);
    }
    for (const id of jutsuIds) {
      const vfx = resolveVfx(id);
      if (!shown.has(id) && vfx.guard) shown.set(id, GUARD_LOOKS[vfx.guard](this.kit, vfx, fighter));
    }
  }
}
