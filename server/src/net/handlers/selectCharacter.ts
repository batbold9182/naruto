import { safeOn } from "./safeOn";
import type { HandlerContext } from "./types";

export function registerSelectCharacter({ member, lobby }: HandlerContext): void {
  safeOn(member.socket, "selectCharacter", ({ characterId }) => {
    if (typeof characterId !== "string") return;
    // No switching characters mid-battle (it would refill HP).
    if (member.room !== lobby) return;
    member.player.selectCharacter(characterId);
    lobby.sync(member, true);
  });
}
