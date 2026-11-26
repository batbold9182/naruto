import type { Player } from "../game/Player";
import type { CastSuccess } from "../game/types";
import type { GameSocket } from "../net/types";

/** A connected player inside a room. */
export interface Member {
  socket: GameSocket;
  player: Player;
  /** Last snapshot sent, to skip unchanged sync ticks. */
  lastSent: string;
}

/**
 * A place where players play together. DojoRoom is free-for-all;
 * DuelRoom (later) implements the same interface for 1v1.
 */
export interface Room {
  readonly id: string;
  join(socket: GameSocket): Member;
  leave(socketId: string): void;
  /** Push the member's HP/chakra to their client (skips if unchanged unless `force`). */
  sync(member: Member, force?: boolean): void;
  /** A member cast successfully: broadcast it and apply its effects. */
  onCast(caster: Member, cast: CastSuccess, now?: number): void;
  start(): void;
  stop(): void;
}
