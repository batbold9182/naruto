// Tells the server when the Dojo screen opens and closes (enterDojo / leaveDojo), so other players can only hit
// you while you're there. After a reconnect, bindSocket sends enterDojo again.
import type { GameStoreApi } from "../store/gameStore";
import type { GameSocket } from "./socket";

/** Returns an unsubscribe function. */
export function bindDojoLifecycle(store: GameStoreApi, socket: Pick<GameSocket, "emit">): () => void {
  return store.subscribe((state, prev) => {
    const isOpen = state.screen.name === "dojo";
    const wasOpen = prev.screen.name === "dojo";
    if (isOpen && !wasOpen) socket.emit("enterDojo");
    if (wasOpen && !isOpen) socket.emit("leaveDojo");
  });
}
