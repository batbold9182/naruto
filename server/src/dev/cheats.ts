// Dev only: test switches (god mode, free chakra, no cooldowns, passive and undying opponent). Registered only when the
// server was started with --cheats (npm run dev:server:cheats), so a normal server ignores devCheats.
import { NO_CHEATS, type DevCheats } from "@naruto/shared";
import type { HandlerContext } from "../net/handlers";
import { safeOn } from "../net/handlers/safeOn";

/** Every cheat name, taken from NO_CHEATS so a new cheat in DevCheats is accepted here automatically. */
const CHEAT_KEYS = Object.keys(NO_CHEATS) as (keyof DevCheats)[];

export function registerDevCheats({ member }: HandlerContext): void {
  safeOn(member.socket, "devCheats", (payload) => {
    const cheats = member.player.cheats;
    for (const key of CHEAT_KEYS) {
      const value = payload[key];
      if (typeof value === "boolean") cheats[key] = value;
    }
    member.socket.emit("devCheatsState", { ...cheats });
  });
}
