import type { HandlerContext } from "./types";

export function registerCastRequest({ member, room }: HandlerContext): void {
  member.socket.on("castRequest", ({ jutsuId }) => {
    const result = member.player.cast(jutsuId);
    if (result.ok) room.onCast(member, result);
    else member.socket.emit("castRejected", { jutsuId, reason: result.reason });
    room.sync(member, true);
  });
}
