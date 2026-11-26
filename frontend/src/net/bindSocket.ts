// Server → client: every server event updates the store (and the log). Nothing else listens to the socket.
import { castRejectedMessage, castResolvedMessage, damagedMessage, signRejectedMessage } from "../game/messages";
import type { GameStoreApi } from "../store/gameStore";
import type { GameSocket } from "./socket";

/** The socket surface used here — lets tests pass a fake. */
export type BindableSocket = Pick<GameSocket, "on" | "emit" | "id">;

export function bindSocket(socket: BindableSocket, store: GameStoreApi): void {
  const s = () => store.getState();

  socket.on("connect", () => {
    s().setOnline(true);
    // A reconnect creates fresh server state — re-send the pick.
    const character = s().character;
    if (character) socket.emit("selectCharacter", { characterId: character.id });
  });
  socket.on("disconnect", () => s().setOnline(false));

  socket.on("welcome", ({ playerId, serverId }) => {
    s().setIdentity(playerId, serverId);
    s().addLog(`Connected to ${serverId}`);
  });
  socket.on("stateSync", (snapshot) => s().setSnapshot(snapshot));

  socket.on("signRejected", (p) => s().addLog(signRejectedMessage(p), "bad"));
  socket.on("castRejected", (p) => s().addLog(castRejectedMessage(p), "bad"));
  socket.on("castResolved", (p) => s().addLog(castResolvedMessage(p, socket.id), "ok"));
  socket.on("damaged", (p) => s().addLog(damagedMessage(p), "bad"));
}
