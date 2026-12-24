// Tells a client how much time is left on cooldowns, guards and the fusion window (the combatState event).
// Sent only when one of them starts, changes or ends: the client counts down by itself in between.
import type { CombatState } from "@naruto/shared";
import type { CombatTimers, Player } from "../game/Player";
import type { GameSocket } from "../net/types";

/** Time left rather than end times, because the client's clock may differ from the server's. */
export function toCombatState(playerId: string, timers: CombatTimers, now: number): CombatState {
  const { cooldowns, guards, fusion, boosted } = timers;
  return {
    playerId,
    cooldowns: Object.fromEntries(Object.entries(cooldowns).map(([id, until]) => [id, until - now])),
    guards: guards.map(({ jutsuId, left, until }) => ({ jutsuId, left, msLeft: until - now })),
    fusion: fusion && { jutsuId: fusion.jutsuId, msLeft: fusion.until - now },
    boosted,
  };
}

/** Sends one player's combatState to one client, skipping it when nothing changed. */
export class CombatSync {
  private lastSent = "";

  /** `guardsOnly`: the opponent's cooldowns and fusion window stay secret. */
  constructor(private readonly guardsOnly = false) {}

  send(socket: GameSocket, player: Player, now: number, force = false): void {
    const all = player.combatTimers(now);
    const timers = this.guardsOnly ? { guards: all.guards, cooldowns: {}, fusion: null, boosted: false } : all;
    const key = JSON.stringify(timers); // end times, so the passing of time isn't a change
    if (!force && key === this.lastSent) return;
    this.lastSent = key;
    socket.emit("combatState", toCombatState(player.id, timers, now));
  }
}
