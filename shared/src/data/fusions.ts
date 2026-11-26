import type { Fusion } from "../types";

/** Element pairs (order-independent) and the fused jutsu they create. */
export const FUSIONS: readonly Fusion[] = [
  { a: "fire", b: "wind", result: "firestorm" },
  { a: "water", b: "lightning", result: "shock_wave" },
  { a: "water", b: "earth", result: "mud_flow" },
  { a: "earth", b: "fire", result: "lava_burst" },
  { a: "wind", b: "water", result: "ice_storm" },
  { a: "fire", b: "water", result: "fizzle" },
];
