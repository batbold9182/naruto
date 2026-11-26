import { Player } from "../game/Player";
import type { CastSuccess } from "../game/types";
import type { GameServer, GameSocket } from "../net/types";
import type { Member, Room } from "./Room";

/**
 * Free-for-all practice room: every member on this instance is in it,
 * and a successful cast hits every other member.
 */
export class DojoRoom implements Room {
  readonly id = "dojo";
  private readonly members = new Map<string, Member>();
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly io: GameServer,
    private readonly syncIntervalMs = 250,
  ) {}

  get size(): number {
    return this.members.size;
  }

  join(socket: GameSocket): Member {
    const member: Member = { socket, player: new Player(socket.id), lastSent: "" };
    this.members.set(socket.id, member);
    void socket.join(this.id);
    return member;
  }

  leave(socketId: string): void {
    this.members.delete(socketId);
  }

  sync(member: Member, force = false): void {
    const snap = member.player.snapshot();
    const key = JSON.stringify(snap);
    if (!force && key === member.lastSent) return;
    member.lastSent = key;
    member.socket.emit("stateSync", snap);
  }

  onCast(caster: Member, cast: CastSuccess, now = Date.now()): void {
    const damage = cast.jutsu.power;
    this.io.to(this.id).emit("castResolved", {
      playerId: caster.player.id,
      jutsuId: cast.jutsu.id,
      fusedFrom: cast.fusedFrom,
      damage,
      serverTs: now,
    });

    for (const target of this.members.values()) {
      if (target === caster || !target.player.takeDamage(damage, now)) continue;
      const snap = target.player.snapshot(now);
      target.socket.emit("damaged", {
        byPlayerId: caster.player.id,
        jutsuId: cast.jutsu.id,
        damage,
        hp: snap.hp,
        knockedOut: snap.knockedOut,
      });
      this.sync(target, true);
    }
  }

  /** Regen tick: push HP/chakra changes so bars fill up live. */
  start(): void {
    this.stop();
    this.timer = setInterval(() => {
      for (const member of this.members.values()) this.sync(member);
    }, this.syncIntervalMs);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }
}
