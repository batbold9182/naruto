import { CHARACTER_BY_ID, type Character } from "@naruto/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { createGameStore, type GameStoreApi } from "../store/gameStore";
import { bindSocket, type BindableSocket } from "./bindSocket";

type Handler = (payload?: unknown) => void;

let store: GameStoreApi;
let handlers: Map<string, Handler>;
let emitted: { event: string; payload: unknown }[];
let battlesEnded: { stageId: string; won: boolean }[];
let clock: number;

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
  battlesEnded = [];
  clock = 1000;
  bindSocket(socket, store, { onBattleEnded: (stageId, won) => battlesEnded.push({ stageId, won }), now: () => clock });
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

  it("goes back into the dojo on reconnect if its screen is open", () => {
    store.getState().navigate({ name: "dojo" });
    serverSends("connect");
    expect(emitted.map((e) => e.event)).toEqual(["enterDojo"]);
  });

  it("stores identity and snapshots", () => {
    serverSends("welcome", { playerId: "me", serverId: "game-1" });
    expect(store.getState()).toMatchObject({ playerId: "me", serverId: "game-1" });
    const snap = {
      characterId: "naruto",
      hp: 100,
      maxHp: 120,
      chakra: 50,
      maxChakra: 150,
      knockedOut: false,
      burning: false,
    };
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
      ["ok", "You cast Bunshin no Jutsu (Clone Jutsu) — 0 damage"],
      ["ok", "Someone cast Katon: Hi no Arashi (Firestorm) (fusion: Fireball Jutsu + Wind Blade) — 90 damage"],
      ["bad", "Fireball Jutsu failed: on cooldown"],
      ["bad", "rat rejected: too fast"],
      ["bad", "Hit by Chidori: -60 HP — knocked out!"],
    ]);
  });
});

describe("bindSocket: story battles", () => {
  const snap = (hp: number) => ({
    characterId: "sasuke",
    hp,
    maxHp: 100,
    chakra: 100,
    maxChakra: 100,
    knockedOut: false,
  });

  beforeEach(() => {
    store.getState().navigate({ name: "battle", stageId: "ch1-4" });
  });

  it("battleStarted sets the opponent and announces the fight", () => {
    serverSends("battleStarted", { stageId: "ch1-4", opponent: snap(100) });
    expect(store.getState().opponent).toEqual(snap(100));
    expect(store.getState().log[0]?.text).toBe("Fight! vs Sasuke Uchiha");
  });

  it("opponentSign builds the opponent's trail; their cast clears it and is logged by name", () => {
    serverSends("battleStarted", { stageId: "ch1-4", opponent: snap(100) });
    serverSends("opponentSign", { sign: "ox" });
    clock += 300;
    serverSends("opponentSign", { sign: "hare" });
    expect(store.getState().opponentSequence).toEqual(["ox", "hare"]);

    serverSends("castResolved", { playerId: "bot", jutsuId: "chidori", damage: 90, serverTs: 0, counter: true });
    expect(store.getState().opponentSequence).toEqual([]);
    expect(store.getState().log[0]).toMatchObject({
      kind: "bad",
      text: "Sasuke Uchiha cast Chidori (Chidori) — 90 damage (counter!)",
    });
  });

  it("opponentState updates their HP", () => {
    serverSends("battleStarted", { stageId: "ch1-4", opponent: snap(100) });
    serverSends("opponentState", snap(40));
    expect(store.getState().opponent?.hp).toBe(40);
  });

  it("battleEnded reports which stage ended, and the result", () => {
    serverSends("battleEnded", { stageId: "ch1-4", won: true });
    expect(battlesEnded).toEqual([{ stageId: "ch1-4", won: true }]);
  });

  it("a reconnect during a battle restarts it", () => {
    store.getState().setCharacter(CHARACTER_BY_ID.get("naruto") as Character);
    store.getState().startFighting();
    serverSends("connect");
    expect(emitted.map((e) => e.event)).toEqual(["selectCharacter", "startBattle"]);
    expect(emitted[1]?.payload).toEqual({ stageId: "ch1-4" });
  });

  it("a reconnect during the countdown doesn't start the battle early", () => {
    store.getState().setCharacter(CHARACTER_BY_ID.get("naruto") as Character);
    serverSends("connect");
    expect(emitted.map((e) => e.event)).toEqual(["selectCharacter"]);
  });

  it("logs rejected battles and blocked hits", () => {
    serverSends("battleRejected", { stageId: "ch1-4", reason: "no character selected" });
    serverSends("damaged", {
      byPlayerId: "bot",
      jutsuId: "fireball",
      damage: 16,
      hp: 84,
      knockedOut: false,
      guarded: true,
    });
    expect(
      store
        .getState()
        .log.map((e) => e.text)
        .reverse(),
    ).toEqual(["Couldn't start the battle: no character selected", "Hit by Fireball Jutsu: -16 HP (blocked)"]);
  });
});

describe("bindSocket: arena effects", () => {
  it("queues an effect for casts during a battle, not in the dojo", () => {
    serverSends("castResolved", { playerId: "me", jutsuId: "kunai_throw", damage: 15, serverTs: 0 });
    expect(store.getState().effects).toEqual([]);

    store.getState().navigate({ name: "battle", stageId: "ch1-1" });
    serverSends("castResolved", { playerId: "me", jutsuId: "kunai_throw", damage: 15, serverTs: 0, counter: true });
    expect(store.getState().effects).toMatchObject([
      { jutsuId: "kunai_throw", from: "me", damage: 15, counter: true, guarded: false },
    ]);
  });
  it("tells the HP director who each hit is for, and resets it on a new battle", () => {
    const calls: string[] = [];
    const director = {
      onCast: (target: string, damage: number) => calls.push(`${target}:${damage}`),
      reset: () => calls.push("reset"),
    };
    const fake = { id: "me", on: (e: string, fn: Handler) => handlers.set(e, fn), emit: () => {} };
    bindSocket(fake as unknown as BindableSocket, store, { director });
    store.getState().navigate({ name: "battle", stageId: "ch1-1" });
    serverSends("castResolved", { playerId: "me", jutsuId: "kunai_throw", damage: 15, serverTs: 0 });
    serverSends("castResolved", { playerId: "bot", jutsuId: "chidori", damage: 90, serverTs: 0 });
    serverSends("battleStarted", { stageId: "ch1-1", opponent: null });
    expect(calls).toEqual(["opponent:15", "me:90", "reset"]);
  });
});
