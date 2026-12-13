// Dev only: Shift + a sign key casts the jutsu at that position in the list (Shift+1 = 1st, … Shift+= = 12th).
// Uses e.code (the physical key), so it works whatever Shift turns the key into ("!", "@", …), and it
// never collides with signs: the sign keyboard reads e.key, and Shift+1 is "!", not "1".

const CODE_TO_INDEX: Readonly<Record<string, number>> = {
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
  Digit4: 3,
  Digit5: 4,
  Digit6: 5,
  Digit7: 6,
  Digit8: 7,
  Digit9: 8,
  Digit0: 9,
  Minus: 10,
  Equal: 11,
};

/** Calls `onIndex(i)` for Shift + a sign key. Returns an unbind function. */
export function bindDevHotkeys(
  onIndex: (index: number) => void,
  target: Pick<Window, "addEventListener" | "removeEventListener"> = window,
): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (!e.shiftKey || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    const index = CODE_TO_INDEX[e.code];
    if (index === undefined) return;
    e.preventDefault();
    onIndex(index);
  };
  target.addEventListener("keydown", onKeyDown);
  return () => target.removeEventListener("keydown", onKeyDown);
}
