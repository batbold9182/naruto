// Every impact, by name. A Record, so the compiler refuses a VfxImpact with no entry here.
// To add one: add the name to VfxImpact (registry.ts), create impacts/<name>.ts, add it below.
import type { Impact } from "../motions/kit";
import type { VfxImpact } from "../registry";
import { arcs } from "./arcs";
import { blossom } from "./blossom";
import { burst } from "./burst";
import { dome } from "./dome";
import { dust } from "./dust";
import { flash } from "./flash";
import { frost } from "./frost";
import { implode } from "./implode";
import { spark } from "./spark";
import { splash } from "./splash";
import { steam } from "./steam";
import { streaks } from "./streaks";

export const IMPACTS: Record<VfxImpact, Impact> = {
  // Element defaults
  spark,
  burst,
  splash,
  dust,
  flash,
  streaks,
  // Signatures and fusions
  dome,
  frost,
  steam,
  arcs,
  implode,
  blossom,
};
