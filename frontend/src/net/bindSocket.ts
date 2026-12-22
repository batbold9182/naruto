// Server → client: every server event updates the store (and the log). Nothing else listens to the socket.
import { BOT_PLAYER_ID, STAGE_BY_ID, opponentName } from "@naruto/shared";
import { castRejectedMessage, castResolvedMessage, damagedMessage, signRejectedMessage } from "../game/messages";
import type { HpDirector } from "../game/hpDirector";
import type { GameStoreApi } from "../store/gameStore";
import type { GameSocket } from "./socket";

/** The socket surface used here — lets tests pass a fake. */
export type BindableSocket = Pick<GameSocket, "on" | "emit" | "id">;

export interface BindSocketOptions {
  /** The server ended the story battle on `stageId`. */
  onBattleEnded?: (stageId: string, won: boolean) => void;
  /** Clock for the opponent's sign trail (performance.now in the app). */
  now?: () => number;
  /** Holds the target's displayed HP until the arena shows the hit landing (story battles). */
  director?: Pick<HpDirector, "onCast" | "reset">;
}

export function bindSocket(socket: BindableSocket, store: GameStoreApi, opts: BindSocketOptions = {}): void {
  const s = () => store.getState();
  const now = opts.now ?? (() => performance.now());

  /** "Sasuke Uchiha" during a battle, "Someone" in the dojo. */
  const otherName = () => {
    const screen = s().screen;
    const stage = screen.name === "battle" ? STAGE_BY_ID.get(screen.stageId) : undefined;
    return stage ? opponentName(stage) : "Someone";
  };

  socket.on("connect", () => {
    s().setOnline(true);
    // A reconnect creates fresh server state — re-send the pick, and rejoin the dojo or restart a battle in progress.
    const character = s().character;
    if (character) socket.emit("selectCharacter", { characterId: character.id });
    const screen = s().screen;
    if (screen.name === "dojo") socket.emit("enterDojo");
    if (character && screen.name === "battle" && s().battlePhase === "fighting") {
      socket.emit("startBattle", { stageId: screen.stageId });
    }
  });
  socket.on("disconnect", () => s().setOnline(false));

  socket.on("welcome", ({ playerId, serverId }) => {
    s().setIdentity(playerId, serverId);
    s().addLog(`Connected to ${serverId}`);
  });
  socket.on("stateSync", (snapshot) => s().setSnapshot(snapshot));

  socket.on("signRejected", (p) => s().addLog(signRejectedMessage(p), "bad"));
  socket.on("castRejected", (p) => s().addLog(castRejectedMessage(p), "bad"));
  socket.on("castResolved", (p) => {
    if (p.playerId === BOT_PLAYER_ID) s().clearOpponentSequence();
    s().addLog(castResolvedMessage(p, socket.id, otherName()), p.playerId === BOT_PLAYER_ID ? "bad" : "ok");
    // In a story battle, the 2D arena animates every cast.
    if (s().screen.name === "battle") {
      // Sent before the new HP, so the target's bar is frozen before it would drop.
      opts.director?.onCast(p.playerId === BOT_PLAYER_ID ? "me" : "opponent", p.damage);
      s().addEffect({
        jutsuId: p.jutsuId,
        from: p.playerId === BOT_PLAYER_ID ? "opponent" : "me",
        damage: p.damage,
        counter: p.counter ?? false,
        guarded: p.guarded ?? false,
      });
    }
  });
  socket.on("damaged", (p) => s().addLog(damagedMessage(p), "bad"));

  // ---- Story battles ----
  socket.on("battleStarted", ({ opponent }) => {
    opts.director?.reset();
    s().setOpponent(null); // clear the previous battle's trail
    s().setOpponent(opponent);
    s().addLog(`Fight! vs ${otherName()}`);
  });
  socket.on("opponentState", (snapshot) => s().setOpponent(snapshot));
  socket.on("opponentSign", ({ sign }) => s().addOpponentSign(sign, now()));
  socket.on("battleRejected", ({ reason }) => s().addLog(`Couldn't start the battle: ${reason}`, "bad"));
  socket.on("battleEnded", ({ stageId, won }) => {
    s().addLog(won ? "Victory!" : "Defeated…", won ? "ok" : "bad");
    opts.onBattleEnded?.(stageId, won);
  });
}
