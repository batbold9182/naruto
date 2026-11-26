// Client → server: what the player does. UI and input call these; they update the store and emit.
import { canUseJutsu, matchJutsu, type Character, type Sign } from "@naruto/shared";
import type { GameSocket } from "../net/socket";
import type { GameStoreApi } from "../store/gameStore";
import { nextSequence } from "./sequence";

export type Emitter = Pick<GameSocket, "emit">;

export interface Commands {
  selectCharacter(character: Character): void;
  /** A sign was locked in (keyboard now, webcam recognizer later). */
  makeSign(sign: Sign, now?: number): void;
}

export function createCommands(store: GameStoreApi, socket: Emitter): Commands {
  const s = () => store.getState();

  return {
    selectCharacter(character) {
      s().setCharacter(character);
      socket.emit("selectCharacter", { characterId: character.id });
      s().addLog(`Playing as ${character.name}`);
    },

    makeSign(sign, now = performance.now()) {
      const { character, snapshot, sequence, lastSignAt } = s();
      if (!character) {
        s().addLog("Pick a character first", "bad");
        return;
      }
      if (snapshot?.knockedOut) return;

      const next = nextSequence(sequence, lastSignAt, sign, now);
      socket.emit("signLocked", { sign, clientTs: Date.now() });

      const jutsu = matchJutsu(next, (j) => canUseJutsu(character, j));
      if (jutsu) {
        socket.emit("castRequest", { jutsuId: jutsu.id });
        s().setSequence([], now);
      } else {
        s().setSequence(next, now);
      }
    },
  };
}
