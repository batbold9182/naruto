import { STAGE_BY_ID } from "@naruto/shared";
import { moveMember } from "../../rooms/Room";
import { StoryBattle } from "../../rooms/StoryBattle";
import { safeOn } from "./safeOn";
import type { HandlerContext } from "./types";

// Note: story progress (which stages are unlocked) lives in the browser for now, so the server
// doesn't check unlocks. Once progress moves to the database, check it here.
export function registerStartBattle({ member, lobby }: HandlerContext): void {
  safeOn(member.socket, "startBattle", ({ stageId }) => {
    const stage = typeof stageId === "string" ? STAGE_BY_ID.get(stageId) : undefined;
    if (!stage) {
      member.socket.emit("battleRejected", { stageId: String(stageId), reason: "unknown stage" });
      return;
    }
    if (!member.player.hasCharacter) {
      member.socket.emit("battleRejected", { stageId: stage.id, reason: "no character selected" });
      return;
    }

    // Already in a battle? Abandon it first.
    if (member.room !== lobby) moveMember(member, lobby);

    const battle = new StoryBattle(stage, member.socket.id, lobby);
    moveMember(member, battle);
    battle.start();
  });
}
