import { safeOn } from "./safeOn";
import type { HandlerContext } from "./types";

export function registerCastRequest({ member }: HandlerContext): void {
  safeOn(member.socket, "castRequest", ({ jutsuId }) => {
    if (typeof jutsuId !== "string") return;
    const result = member.player.cast(jutsuId);
    if (result.ok) member.room.onCast(member, result);
    else member.socket.emit("castRejected", { jutsuId, reason: result.reason });
    member.room.sync(member, true);
  });
}
