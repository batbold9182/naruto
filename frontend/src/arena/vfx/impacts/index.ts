// Every impact, by name. A Record, so the compiler refuses a VfxImpact with no entry here.
// To add one: add the name to VfxImpact (registry.ts), create impacts/<name>.ts, add it below.
import type { Impact } from "../motions/kit";
import type { VfxImpact } from "../registry";
import { burst } from "./burst";
import { dust } from "./dust";
import { flash } from "./flash";
import { spark } from "./spark";
import { splash } from "./splash";
import { streaks } from "./streaks";
import { dome } from "./dome";

export const IMPACTS: Record<VfxImpact, Impact> = { spark, burst, splash, dust, flash, streaks, dome };
