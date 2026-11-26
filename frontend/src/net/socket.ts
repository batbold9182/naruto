import type { ClientToServerEvents, ServerToClientEvents } from "@naruto/shared";
import { io, type Socket } from "socket.io-client";

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Same-origin socket (Vite proxies /socket.io to the game server). Call .connect() to start. */
export function createSocket(): GameSocket {
  return io({ autoConnect: false });
}
