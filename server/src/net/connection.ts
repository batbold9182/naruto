import { Player } from "../game/Player";
import type { Member, Room } from "../rooms/Room";
import { registerDevCheats } from "../dev/cheats";
import { registerHandlers } from "./handlers";
import type { GameSocket } from "./types";

/** Runs once per new socket: create the member, put them in the lobby, greet, sync, wire handlers. */
export function handleConnection(socket: GameSocket, lobby: Room, serverId: string, devCheats = false): Member {
  const member: Member = { socket, player: new Player(socket.id), lastSent: "", room: lobby };
  lobby.add(member);
  socket.on("disconnect", () => member.room.remove(member));

  socket.emit("welcome", { playerId: member.player.id, serverId });
  lobby.sync(member, true);
  registerHandlers({ member, lobby });
  if (devCheats) registerDevCheats({ member, lobby });
  return member;
}
