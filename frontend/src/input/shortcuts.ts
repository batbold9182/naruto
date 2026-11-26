export interface ShortcutHandlers {
  toggleCamera(): void;
}

/** Global keyboard shortcuts (not signs). Returns an unbind function. */
export function bindShortcuts(
  handlers: ShortcutHandlers,
  target: Pick<Window, "addEventListener" | "removeEventListener"> = window,
): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") handlers.toggleCamera();
  };
  target.addEventListener("keydown", onKeyDown);
  return () => target.removeEventListener("keydown", onKeyDown);
}
