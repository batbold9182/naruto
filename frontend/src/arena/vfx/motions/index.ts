// Every motion, by name. VfxPlayer.play looks the jutsu's motion up here. It's a full Record, so TypeScript
// refuses to build if a motion in VfxMotion (registry.ts) has no entry. To add a motion: a file like
// vortex.ts, then one line here.
import type { VfxMotion } from "../registry";
import { bolt } from "./bolt";
import { clone } from "./clone";
import { ground } from "./ground";
import { guard } from "./guard";
import type { Motion } from "./kit";
import { lotus } from "./lotus";
import { projectile } from "./projectile";
import { rush } from "./rush";
import { shockwave } from "./shockwave";
import { slash } from "./slash";
import { volley } from "./volley";
import { vortex } from "./vortex";
import { wave } from "./wave";
import { whirlwind } from "./whirlwind";

export const MOTIONS: Record<VfxMotion, Motion> = {
  // attacks: resolve at contact (contactMs)
  projectile,
  slash,
  bolt,
  rush,
  volley,
  ground,
  wave,
  shockwave,
  vortex,
  whirlwind,
  lotus,
  // defensive: no hit
  guard,
  clone,
};
