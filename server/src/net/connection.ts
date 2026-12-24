import { Player } from "../game/Player";
import { CombatSync } from "../rooms/combatSync";
import type { Member } from "../rooms/Room";
import { registerDevCheats } from "../dev/cheats";
import { registerHandlers, type SharedRooms } from "./handlers";
import type { GameSocket } from "./types";

/** Runs once per new socket: create the member, put them in the lobby, greet, sync, wire handlers. */
export function handleConnection(socket: GameSocket, rooms: SharedRooms, serverId: string, devCheats = false): Member {
  const { lobby } = rooms;
  const member: Member = { socket, player: new Player(socket.id), lastSent: "", combat: new CombatSync(), room: lobby };
  lobby.add(member);
  socket.on("disconnect", () => member.room.remove(member));

  socket.emit("welcome", { playerId: member.player.id, serverId });
  lobby.sync(member, true);
  registerHandlers({ member, ...rooms });
  if (devCheats) registerDevCheats({ member, ...rooms });
  return member;
}
