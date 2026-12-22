import type { Player } from "../game/Player";
import type { CastSuccess } from "../game/types";
import type { GameSocket } from "../net/types";

/** A connected human player. Lives as long as the socket; moves between rooms. */
export interface Member {
  socket: GameSocket;
  player: Player;
  /** Last snapshot sent, to skip unchanged sync ticks. */
  lastSent: string;
  /** The room the member is in right now (the lobby, the dojo, or a story battle). */
  room: Room;
}

/**
 * A place where play happens. Lobby is where players wait between fights (nobody gets hit);
 * DojoRoom is the free-for-all; StoryBattle is one human vs the computer.
 * Handlers only talk to `member.room`, so new room types don't need handler changes.
 */
export interface Room {
  readonly id: string;
  add(member: Member): void;
  remove(member: Member): void;
  /** Push the member's HP/chakra to their client (skips if unchanged unless `force`). */
  sync(member: Member, force?: boolean): void;
  /** A member cast successfully: broadcast it and apply its effects. */
  onCast(caster: Member, cast: CastSuccess, now?: number): void;
}

/** Shared by rooms: send a stateSync if the snapshot changed (or always when forced). */
export function syncMember(member: Member, force = false, now = Date.now()): void {
  const snap = member.player.snapshot(now);
  const key = JSON.stringify(snap);
  if (!force && key === member.lastSent) return;
  member.lastSent = key;
  member.socket.emit("stateSync", snap);
}

/** Move a member from their current room into `to`. */
export function moveMember(member: Member, to: Room): void {
  if (member.room === to) return;
  member.room.remove(member);
  member.room = to;
  to.add(member);
}
