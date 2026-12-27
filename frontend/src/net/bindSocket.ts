// Server → client: every server event updates the store (and the log). Nothing else listens to the socket.
import { BOT_PLAYER_ID, HIT_DELAY_MS, JUTSU_BY_ID, STAGE_BY_ID, dealsDamage, opponentName } from "@naruto/shared";
import { castRejectedMessage, castResolvedMessage, hitLandedMessage, signRejectedMessage } from "../game/messages";
import { toCombatView, toGuardViews } from "../game/combatView";
import type { GameStoreApi } from "../store/gameStore";
import type { GameSocket } from "./socket";

/** The socket surface used here — lets tests pass a fake. */
export type BindableSocket = Pick<GameSocket, "on" | "emit" | "id">;

export interface BindSocketOptions {
  /** The server ended the story battle on `stageId`. */
  onBattleEnded?: (stageId: string, won: boolean) => void;
  /** Clock for the opponent's sign trail (performance.now in the app). */
  now?: () => number;
}

export function bindSocket(socket: BindableSocket, store: GameStoreApi, opts: BindSocketOptions = {}): void {
  const s = () => store.getState();
  const now = opts.now ?? (() => performance.now());

  const inBattle = () => s().screen.name === "battle";
  const sideOf = (playerId: string) => (playerId === BOT_PLAYER_ID ? "opponent" : "me");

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
    if (p.playerId === BOT_PLAYER_ID) {
      s().clearOpponentSequence();
      const jutsu = JUTSU_BY_ID.get(p.jutsuId);
      if (jutsu && dealsDamage(jutsu)) s().setIncoming({ jutsuId: p.jutsuId, endsAt: now() + HIT_DELAY_MS });
    }
    s().addLog(castResolvedMessage(p, socket.id, otherName()), p.playerId === BOT_PLAYER_ID ? "bad" : "ok");
    // In a story battle, the 2D arena animates every cast (and its hit, when it lands).
    if (!inBattle()) return;
    s().addEffect({
      kind: "cast",
      jutsuId: p.jutsuId,
      from: sideOf(p.playerId),
      ...(p.fusedFrom && { fusedFrom: p.fusedFrom }),
    });
  });
  socket.on("hitLanded", (p) => {
    if (p.byPlayerId === BOT_PLAYER_ID) s().setIncoming(null);
    s().addLog(hitLandedMessage(p, socket.id), p.byPlayerId === socket.id || p.damage === 0 ? "ok" : "bad");
    if (!inBattle()) return;
    const { jutsuId, damage, counter, absorbed, dodged, shieldBroken } = p;
    s().addEffect({
      kind: "hit",
      jutsuId,
      from: sideOf(p.byPlayerId),
      damage,
      counter,
      absorbed,
      dodged,
      shieldBroken,
    });
  });
  socket.on("combatState", (p) => {
    if (p.playerId === BOT_PLAYER_ID) s().setOpponentGuards(toGuardViews(p.guards, now()));
    else s().setCombat(toCombatView(p, now()));
  });

  // ---- Story battles ----
  socket.on("battleStarted", ({ opponent }) => {
    s().setOpponent(null); // clear the previous battle's trail
    s().setOpponentGuards([]);
    s().setIncoming(null);
    s().setGoalsDone([]);
    s().setOpponent(opponent);
    s().addLog(`Fight! vs ${otherName()}`);
  });
  socket.on("goalProgress", ({ done }) => s().setGoalsDone(done));
  socket.on("opponentState", (snapshot) => s().setOpponent(snapshot));
  socket.on("opponentSign", ({ sign }) => s().addOpponentSign(sign, now()));
  socket.on("battleRejected", ({ reason }) => s().addLog(`Couldn't start the battle: ${reason}`, "bad"));
  socket.on("battleEnded", ({ stageId, won }) => {
    s().addLog(won ? "Victory!" : "Defeated…", won ? "ok" : "bad");
    opts.onBattleEnded?.(stageId, won);
  });
}
