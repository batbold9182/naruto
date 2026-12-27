// Client → server: what the player does. UI and input call these; they update the store and emit.
import {
  CHARACTERS,
  STARTER_CHARACTER_IDS,
  canUseJutsu,
  isCharacterUnlocked,
  matchJutsu,
  type Character,
  type Sign,
} from "@naruto/shared";
import type { GameSocket } from "../net/socket";
import type { GameStoreApi } from "../store/gameStore";
import { activeCharacter } from "./activeCharacter";
import { nextSequence } from "./sequence";

export type Emitter = Pick<GameSocket, "emit">;

export interface Commands {
  /** Ignored (with a log line) for characters not unlocked yet. */
  selectCharacter(character: Character): void;
  /** Pick the starter if no character is picked yet (the Academy's practice fights). */
  ensureCharacter(): void;
  /** A sign was locked in (keyboard now, webcam recognizer later). */
  makeSign(sign: Sign, now?: number): void;
}

export function createCommands(store: GameStoreApi, socket: Emitter): Commands {
  const s = () => store.getState();

  const commands: Commands = {
    selectCharacter(character) {
      if (!isCharacterUnlocked(character.id, new Set(s().clearedStages))) {
        s().addLog(`${character.name} is locked — beat them in story mode first`, "bad");
        return;
      }
      s().setCharacter(character);
      socket.emit("selectCharacter", { characterId: character.id });
      s().addLog(`Playing as ${character.name}`);
    },

    ensureCharacter() {
      const starter = CHARACTERS.find((c) => STARTER_CHARACTER_IDS.includes(c.id));
      if (!s().character && starter) commands.selectCharacter(starter);
    },

    makeSign(sign, now = performance.now()) {
      const { snapshot, sequence, lastSignAt } = s();
      const character = activeCharacter(s());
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
        s().completeSequence(next, now);
      } else {
        s().setSequence(next, now);
      }
    },
  };
  return commands;
}
