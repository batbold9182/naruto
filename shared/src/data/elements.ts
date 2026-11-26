export const ELEMENTS = ["fire", "wind", "lightning", "earth", "water", "none"] as const;
export type Element = (typeof ELEMENTS)[number];

/** "Release" names, used as jutsu name prefixes (e.g. Katon: …). */
export const ELEMENT_ROMAJI: Readonly<Record<Element, string>> = {
  fire: "Katon",
  wind: "Fūton",
  lightning: "Raiton",
  earth: "Doton",
  water: "Suiton",
  none: "",
};

/** Counter cycle: each element beats the one it maps to. */
export const BEATS: Readonly<Record<Exclude<Element, "none">, Element>> = {
  fire: "wind",
  wind: "lightning",
  lightning: "earth",
  earth: "water",
  water: "fire",
};
