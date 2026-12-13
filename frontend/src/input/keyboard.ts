import { SIGN_KEYS } from "@naruto/shared";
import type { SignSource } from "./SignSource";

/** Keyboard fallback: 1–9, 0, -, = are the 12 signs (see SIGN_KEYS). Practice / dev only. */
export function createKeyboardSignSource(
  target: Pick<Window, "addEventListener" | "removeEventListener"> = window,
): SignSource {
  return {
    start(onSign) {
      const onKeyDown = (e: KeyboardEvent) => {
        // With a modifier held it's a shortcut (e.g. the dev Shift+number casts), never a sign —
        // even on layouts where Shift+key still types a digit.
        if (e.repeat || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        const sign = SIGN_KEYS[e.key];
        if (sign) onSign(sign);
      };
      target.addEventListener("keydown", onKeyDown);
      return () => target.removeEventListener("keydown", onKeyDown);
    },
  };
}
