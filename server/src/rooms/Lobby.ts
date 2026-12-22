import { syncMember, type Member, type Room } from "./Room";

/**
 * Where players are while they're in menus, dialogue or a countdown: nobody can hit or be hit here.
 * Everyone starts here, and comes back after the dojo or a story battle. It keeps no list and runs no regen
 * tick, because these screens don't show HP (it still regenerates: Player works it out from elapsed time).
 */
export class Lobby implements Room {
  readonly id = "lobby";

  add(): void {}

  remove(): void {}

  sync(member: Member, force = false): void {
    syncMember(member, force);
  }

  /** A cast hits nobody. The game doesn't take signs on these screens, but a client could still send them. */
  onCast(): void {}
}
