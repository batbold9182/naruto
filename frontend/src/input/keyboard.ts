import { SIGN_KEYS } from "@naruto/shared";
import type { SignSource } from "./SignSource";

/** Keyboard fallback: 1–9, 0, -, = are the 12 signs (see SIGN_KEYS). Practice / dev only. */
export function createKeyboardSignSource(
  target: Pick<Window, "addEventListener" | "removeEventListener"> = window,
): SignSource {
  return {
    start(onSign) {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.repeat) return;
        const sign = SIGN_KEYS[e.key];
        if (sign) onSign(sign);
      };
      target.addEventListener("keydown", onKeyDown);
      return () => target.removeEventListener("keydown", onKeyDown);
    },
  };
}
