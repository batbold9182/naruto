import { CHARACTER_BY_ID, type Character } from "@naruto/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { createGameStore, type GameStoreApi } from "../store/gameStore";
import { bindSocket, type BindableSocket } from "./bindSocket";

type Handler = (payload?: unknown) => void;

let store: GameStoreApi;
let handlers: Map<string, Handler>;
let emitted: { event: string; payload: unknown }[];

/** Simulate the server sending an event. */
const serverSends = (event: string, payload?: unknown) => handlers.get(event)?.(payload);

beforeEach(() => {
  store = createGameStore();
  handlers = new Map();
  emitted = [];
  const socket = {
    id: "me",
    on(event: string, fn: Handler) {
      handlers.set(event, fn);
    },
    emit(event: string, payload: unknown) {
      emitted.push({ event, payload });
    },
  } as unknown as BindableSocket;
  bindSocket(socket, store);
});

describe("bindSocket", () => {
  it("tracks connection state", () => {
    serverSends("connect");
    expect(store.getState().online).toBe(true);
    serverSends("disconnect");
    expect(store.getState().online).toBe(false);
  });

  it("re-sends the character pick on reconnect", () => {
    store.getState().setCharacter(CHARACTER_BY_ID.get("gaara") as Character);
    serverSends("connect");
    expect(emitted).toEqual([{ event: "selectCharacter", payload: { characterId: "gaara" } }]);
  });

  it("stores identity and snapshots", () => {
    serverSends("welcome", { playerId: "me", serverId: "game-1" });
    expect(store.getState()).toMatchObject({ playerId: "me", serverId: "game-1" });
    const snap = { characterId: "naruto", hp: 100, maxHp: 120, chakra: 50, maxChakra: 150, knockedOut: false };
    serverSends("stateSync", snap);
    expect(store.getState().snapshot).toEqual(snap);
  });

  it("logs casts, rejections and hits", () => {
    serverSends("castResolved", { playerId: "me", jutsuId: "clone", damage: 0, serverTs: 0 });
    serverSends("castResolved", {
      playerId: "other",
      jutsuId: "firestorm",
      fusedFrom: ["fireball", "wind_blade"],
      damage: 90,
      serverTs: 0,
    });
    serverSends("castRejected", { jutsuId: "fireball", reason: "on cooldown" });
    serverSends("signRejected", { sign: "rat", reason: "too fast" });
    serverSends("damaged", { byPlayerId: "other", jutsuId: "chidori", damage: 60, hp: 0, knockedOut: true });

    expect(
      store
        .getState()
        .log.map((e) => [e.kind, e.text])
        .reverse(),
    ).toEqual([
      ["ok", "You cast Bunshin no Jutsu (Clone Jutsu) — 0 power"],
      ["ok", "Someone cast Katon: Hi no Arashi (Firestorm) (fusion: Fireball Jutsu + Wind Blade) — 90 power"],
      ["bad", "Fireball Jutsu failed: on cooldown"],
      ["bad", "rat rejected: too fast"],
      ["bad", "Hit by Chidori: -60 HP — knocked out!"],
    ]);
  });
});
