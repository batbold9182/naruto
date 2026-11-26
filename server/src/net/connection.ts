import type { Room } from "../rooms/Room";
import { registerHandlers } from "./handlers";
import type { GameSocket } from "./types";

/** Runs once per new socket: join the room, greet, send initial state, wire handlers. */
export function handleConnection(socket: GameSocket, room: Room, serverId: string): void {
  const member = room.join(socket);
  socket.on("disconnect", () => room.leave(socket.id));

  socket.emit("welcome", { playerId: member.player.id, serverId });
  room.sync(member, true);
  registerHandlers({ member, room });
}
