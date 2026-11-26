import { isSign } from "@naruto/shared";
import type { HandlerContext } from "./types";

export function registerSignLocked({ member }: HandlerContext): void {
  member.socket.on("signLocked", ({ sign }) => {
    if (!isSign(sign)) return;
    const result = member.player.addSign(sign);
    if (result.ok) member.socket.emit("signAccepted", { sign });
    else member.socket.emit("signRejected", { sign, reason: result.reason });
  });
}
