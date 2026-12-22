import { moveMember } from "../../rooms/Room";
import { safeOn } from "./safeOn";
import type { HandlerContext } from "./types";

/** The Dojo screen closed: back to the lobby, where nobody can hit them. No-op outside the dojo. */
export function registerLeaveDojo({ member, lobby, dojo }: HandlerContext): void {
  safeOn(member.socket, "leaveDojo", () => {
    if (member.room === dojo) moveMember(member, lobby);
  });
}
