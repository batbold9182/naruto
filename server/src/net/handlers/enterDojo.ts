import { moveMember } from "../../rooms/Room";
import { safeOn } from "./safeOn";
import type { HandlerContext } from "./types";

/** The Dojo screen opened: from now on this player can hit, and be hit by, everyone else in the dojo. */
export function registerEnterDojo({ member, lobby, dojo }: HandlerContext): void {
  safeOn(member.socket, "enterDojo", () => {
    // Only from the lobby: a battle has to be left first (leaveBattle).
    if (member.room !== lobby) return;
    moveMember(member, dojo);
    dojo.sync(member, true);
  });
}
