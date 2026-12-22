import { applyHit } from "../game/applyHit";
import type { CastSuccess } from "../game/types";
import type { GameServer } from "../net/types";
import { syncMember, type Member, type Room } from "./Room";

/**
 * Free-for-all practice room: players join while their Dojo screen is open (enterDojo / leaveDojo),
 * and a successful cast hits every other member (with counters and guards applied per target).
 */
export class DojoRoom implements Room {
  readonly id = "dojo";
  private readonly members = new Set<Member>();
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly io: GameServer,
    private readonly syncIntervalMs = 250,
  ) {}

  get size(): number {
    return this.members.size;
  }

  add(member: Member): void {
    this.members.add(member);
    void member.socket.join(this.id);
  }

  remove(member: Member): void {
    this.members.delete(member);
    void member.socket.leave(this.id);
  }

  sync(member: Member, force = false): void {
    syncMember(member, force);
  }

  onCast(caster: Member, cast: CastSuccess, now = Date.now()): void {
    this.io.to(this.id).emit("castResolved", {
      playerId: caster.player.id,
      jutsuId: cast.jutsu.id,
      fusedFrom: cast.fusedFrom,
      damage: cast.jutsu.power,
      serverTs: now,
    });

    for (const target of this.members) {
      if (target === caster) continue;
      const hit = applyHit(cast.jutsu, target.player, now);
      if (!hit.landed) continue;
      target.socket.emit("damaged", {
        byPlayerId: caster.player.id,
        jutsuId: cast.jutsu.id,
        damage: hit.damage,
        hp: hit.after.hp,
        knockedOut: hit.after.knockedOut,
        counter: hit.counter,
        guarded: hit.guarded,
      });
      this.sync(target, true);
    }
  }

  /** Regen tick: push HP/chakra changes so bars fill up live. */
  start(): void {
    this.stop();
    this.timer = setInterval(() => {
      for (const member of this.members) this.sync(member);
    }, this.syncIntervalMs);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }
}
