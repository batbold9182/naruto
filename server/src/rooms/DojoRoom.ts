import { FlyingHits } from "../game/FlyingHits";
import type { CastSuccess } from "../game/types";
import type { GameServer } from "../net/types";
import { syncMember, type Member, type Room } from "./Room";

/** How often flying hits are checked. */
const HIT_CHECK_MS = 50;

/**
 * Free-for-all practice room: players join while their Dojo screen is open (enterDojo / leaveDojo),
 * and a successful cast flies at every other member (counters and guards apply per target when it lands).
 */
export class DojoRoom implements Room {
  readonly id = "dojo";
  private readonly members = new Set<Member>();
  private readonly hits = new FlyingHits();
  private timers: ReturnType<typeof setInterval>[] = [];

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
    this.hits.cancelFor(member.player);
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
      boosted: cast.boosted,
      guardKept: cast.guardKept,
      tooLittleToFuse: cast.tooLittleToFuse,
      serverTs: now,
    });

    for (const target of this.members) {
      if (target !== caster) this.hits.launch(caster.player, target.player, cast, now);
    }
  }

  /** Land the hits that are due: the target and the caster both hear about it. */
  landHits(now = Date.now()): void {
    for (const hit of this.hits.land(now)) {
      for (const member of this.members) {
        const { id } = member.player;
        if (id === hit.byPlayerId || id === hit.targetId) member.socket.emit("hitLanded", hit);
        if (id === hit.targetId) syncMember(member, true, now);
      }
    }
  }

  /** Land hits on time, and push HP/chakra changes (regen) so bars fill up live. */
  start(): void {
    this.stop();
    this.timers = [
      setInterval(() => this.landHits(), HIT_CHECK_MS),
      setInterval(() => {
        for (const member of this.members) this.sync(member);
      }, this.syncIntervalMs),
    ];
  }

  stop(): void {
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];
  }
}
