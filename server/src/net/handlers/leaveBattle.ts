import { moveMember } from "../../rooms/Room";
import { StoryBattle } from "../../rooms/StoryBattle";
import { safeOn } from "./safeOn";
import type { HandlerContext } from "./types";

/** The client left the battle screen (retreat, or the battle is over): back to the lobby, healed. No-op if not in a battle. */
export function registerLeaveBattle({ member, lobby }: HandlerContext): void {
  safeOn(member.socket, "leaveBattle", () => {
    if (!(member.room instanceof StoryBattle)) return;
    moveMember(member, lobby);
    member.player.reset();
    lobby.sync(member, true);
  });
}
