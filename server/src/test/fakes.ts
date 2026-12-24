// Minimal stand-ins for Socket.IO so rooms and handlers can be tested without a network.
import { Player } from "../game/Player";
import type { GameServer, GameSocket } from "../net/types";
import type { SharedRooms } from "../net/handlers";
import { CombatSync } from "../rooms/combatSync";
import { DojoRoom } from "../rooms/DojoRoom";
import { Lobby } from "../rooms/Lobby";
import type { Member, Room } from "../rooms/Room";

/** A member (with a fresh Player) placed into `room`. */
export function fakeMember(room: Room, id: string): { member: Member; client: FakeSocket } {
  const client = fakeSocket(id);
  const member: Member = {
    socket: client.socket,
    player: new Player(id),
    lastSent: "",
    combat: new CombatSync(),
    room,
  };
  room.add(member);
  return { member, client };
}

type Handler = (payload: never) => void;

export interface FakeSocket {
  socket: GameSocket;
  /** Everything emitted to this socket, in order. */
  emitted: { event: string; payload: unknown }[];
  /** Rooms this socket joined. */
  rooms: string[];
  /** Simulate the client sending an event. */
  send(event: string, payload: unknown): void;
  /** Payloads of one event type emitted to this socket. */
  sent<T = unknown>(event: string): T[];
}

export function fakeSocket(id: string): FakeSocket {
  const handlers = new Map<string, Handler[]>();
  const emitted: FakeSocket["emitted"] = [];
  const rooms: string[] = [];
  const socket = {
    id,
    on(event: string, fn: Handler) {
      handlers.set(event, [...(handlers.get(event) ?? []), fn]);
      return socket;
    },
    emit(event: string, payload: unknown) {
      emitted.push({ event, payload });
      return true;
    },
    join(room: string) {
      if (!rooms.includes(room)) rooms.push(room);
    },
    leave(room: string) {
      const i = rooms.indexOf(room);
      if (i >= 0) rooms.splice(i, 1);
    },
  };
  return {
    socket: socket as unknown as GameSocket,
    emitted,
    rooms,
    send(event, payload) {
      for (const fn of handlers.get(event) ?? []) fn(payload as never);
    },
    sent<T>(event: string) {
      return emitted.filter((e) => e.event === event).map((e) => e.payload as T);
    },
  };
}

export interface FakeIo {
  io: GameServer;
  /** Room broadcasts: io.to(room).emit(event, payload). */
  broadcasts: { room: string; event: string; payload: unknown }[];
}

export function fakeIo(): FakeIo {
  const broadcasts: FakeIo["broadcasts"] = [];
  const io = {
    to(room: string) {
      return {
        emit(event: string, payload: unknown) {
          broadcasts.push({ room, event, payload });
          return true;
        },
      };
    },
  };
  return { io: io as unknown as GameServer, broadcasts };
}

/** The shared rooms of a server, as index.ts creates them. */
export function fakeRooms(io: GameServer = fakeIo().io): SharedRooms & { dojo: DojoRoom } {
  return { lobby: new Lobby(), dojo: new DojoRoom(io) };
}
