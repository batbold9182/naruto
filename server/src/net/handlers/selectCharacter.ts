import type { HandlerContext } from "./types";

export function registerSelectCharacter({ member, room }: HandlerContext): void {
  member.socket.on("selectCharacter", ({ characterId }) => {
    if (typeof characterId !== "string") return;
    member.player.selectCharacter(characterId);
    room.sync(member, true);
  });
}
