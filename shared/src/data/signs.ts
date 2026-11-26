export const SIGNS = [
  "rat",
  "ox",
  "tiger",
  "hare",
  "dragon",
  "snake",
  "horse",
  "ram",
  "monkey",
  "bird",
  "dog",
  "boar",
] as const;

export type Sign = (typeof SIGNS)[number];

export function isSign(value: unknown): value is Sign {
  return typeof value === "string" && (SIGNS as readonly string[]).includes(value);
}

/** Japanese reading of each sign (zodiac names). */
export const SIGN_ROMAJI: Readonly<Record<Sign, string>> = {
  rat: "Ne",
  ox: "Ushi",
  tiger: "Tora",
  hare: "U",
  dragon: "Tatsu",
  snake: "Mi",
  horse: "Uma",
  ram: "Hitsuji",
  monkey: "Saru",
  bird: "Tori",
  dog: "Inu",
  boar: "I",
};

/** Keyboard fallback (practice / dev only). */
export const SIGN_KEYS: Readonly<Record<string, Sign>> = {
  "1": "rat",
  "2": "ox",
  "3": "tiger",
  "4": "hare",
  "5": "dragon",
  "6": "snake",
  "7": "horse",
  "8": "ram",
  "9": "monkey",
  "0": "bird",
  "-": "dog",
  "=": "boar",
};
