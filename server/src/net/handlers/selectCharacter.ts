import { StoryBattle } from "../../rooms/StoryBattle";
import { safeOn } from "./safeOn";
import type { HandlerContext } from "./types";

export function registerSelectCharacter({ member }: HandlerContext): void {
  safeOn(member.socket, "selectCharacter", ({ characterId }) => {
    if (typeof characterId !== "string") return;
    // No switching characters mid-battle (it would refill HP).
    if (member.room instanceof StoryBattle) return;
    member.player.selectCharacter(characterId);
    member.room.sync(member, true);
  });
}
