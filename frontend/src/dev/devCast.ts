// Dev only: cast a jutsu by id or by list position, through the normal sign path.
import { JUTSU_BY_ID, type Jutsu } from "@naruto/shared";
import { activeCharacter } from "../game/activeCharacter";
import type { Commands } from "../game/commands";
import type { GameStoreApi } from "../store/gameStore";
import { canWeaveSigns } from "../store/screens";
import { WEAVE_GAP_MS, jutsuAt, weave, type Schedule } from "./weave";

export interface DevCaster {
  /** Cast by jutsu id ("amaterasu") or by 0-based position in the jutsu list. Returns what it cast. */
  cast(which: string | number): Jutsu | undefined;
}

export function createDevCaster(
  store: GameStoreApi,
  commands: Pick<Commands, "makeSign">,
  schedule?: Schedule,
): DevCaster {
  let cancelRunning: (() => void) | null = null;

  return {
    cast(which) {
      const character = activeCharacter(store.getState());
      const jutsu = typeof which === "number" ? jutsuAt(character, which) : JUTSU_BY_ID.get(which);
      if (!jutsu) {
        store.getState().addLog(`Dev: no jutsu ${JSON.stringify(which)}`, "bad");
        return undefined;
      }
      // A new cast replaces one still being woven, so their signs don't mix.
      cancelRunning?.();
      // Drop signs already made: a leftover bird + Raikiri's ox hare monkey would cast Lightning Spear.
      const { lastSignAt, setSequence } = store.getState();
      setSequence([], lastSignAt);
      // The server rejects signs that come too fast, so keep the usual gap after the last one (0: none yet).
      const startDelayMs = lastSignAt ? Math.max(0, lastSignAt + WEAVE_GAP_MS - performance.now()) : 0;
      cancelRunning = weave(
        jutsu.signs,
        (sign) => {
          // Same gate as the keyboard: no signs in menus, dialogue or the countdown.
          const { screen, battlePhase } = store.getState();
          if (canWeaveSigns(screen, battlePhase)) commands.makeSign(sign);
        },
        schedule,
        startDelayMs,
      );
      return jutsu;
    },
  };
}
