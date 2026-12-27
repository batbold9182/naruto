import { CHARACTER_BY_ID, HIT_DELAY_MS, type Character } from "@naruto/shared";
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
      guards: [],
      lastElement: null,
    };
    serverSends("stateSync", snap);
    expect(store.getState().snapshot).toEqual(snap);
  });

  it("logs casts, rejections and hits", () => {
    serverSends("castResolved", { playerId: "me", jutsuId: "clone", serverTs: 0 });
    serverSends("castResolved", {
      playerId: "other",
      jutsuId: "firestorm",
      fusedFrom: ["fireball", "wind_blade"],
      serverTs: 0,
    });
    serverSends("castRejected", { jutsuId: "fireball", reason: "on cooldown" });
    serverSends("signRejected", { sign: "rat", reason: "too fast" });
    const hit = {
      damage: 60,
      hp: 0,
      knockedOut: false,
      counter: false,
      absorbed: 0,
      dodged: false,
      shieldBroken: false,
    };
    serverSends("hitLanded", { ...hit, byPlayerId: "me", targetId: "other", jutsuId: "fireball", counter: true });
    serverSends("hitLanded", { ...hit, byPlayerId: "other", targetId: "me", jutsuId: "chidori", knockedOut: true });
    serverSends("hitLanded", {
      ...hit,
      byPlayerId: "me",
      targetId: "other",
      jutsuId: "fireball",
      damage: 0,
      dodged: true,
    });
    serverSends("hitLanded", {
      ...hit,
      byPlayerId: "other",
      targetId: "me",
      jutsuId: "chidori",
      damage: 0,
      dodged: true,
    });
    const blocked = { ...hit, damage: 0, absorbed: 15 };
    serverSends("hitLanded", { ...blocked, byPlayerId: "other", targetId: "me", jutsuId: "kunai_throw" });
    serverSends("hitLanded", { ...blocked, byPlayerId: "me", targetId: "other", jutsuId: "kunai_throw" });
    serverSends("castResolved", { playerId: "me", jutsuId: "fireball", serverTs: 0, boosted: true });
    serverSends("castResolved", { playerId: "me", jutsuId: "clone", serverTs: 0, guardKept: "earth_wall" });
    serverSends("castResolved", { playerId: "me", jutsuId: "wind_blade", serverTs: 0, tooLittleToFuse: true });

    expect(
      store
        .getState()
        .log.map((e) => [e.kind, e.text])
        .reverse(),
    ).toEqual([
      ["ok", "You cast Bunshin no Jutsu (Clone Jutsu)"],
      ["ok", "Someone cast Katon: Hi no Arashi (Firestorm) (fusion: Fireball Jutsu + Wind Blade)"],
      ["bad", "Fireball Jutsu failed: on cooldown"],
      ["bad", "rat rejected: too fast"],
      ["ok", "Your Fireball Jutsu hit: -60 HP (counter!)"],
      ["bad", "Hit by Chidori: -60 HP — knocked out!"],
      ["ok", "Your Fireball Jutsu was dodged"],
      ["ok", "You dodged Chidori!"],
      ["ok", "You blocked Kunai Throw (15 damage)"],
      ["ok", "Your Kunai Throw was blocked (15 damage)"],
      ["ok", "You cast Katon: Gōkakyū no Jutsu (Fireball Jutsu) — stronger after the dodge!"],
      ["ok", "You cast Bunshin no Jutsu (Clone Jutsu) — no effect: your Earth Wall is stronger"],
      ["ok", "You cast Fūton: Kaze no Yaiba (Wind Blade) — not enough chakra to fuse"],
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

  it("goalProgress is kept, and a new battle starts without any", () => {
    serverSends("battleStarted", { stageId: "academy-signs", opponent: snap(100) });
    serverSends("goalProgress", { done: [2, 0] });
    expect(store.getState().goalsDone).toEqual([2, 0]);
    serverSends("battleStarted", { stageId: "ch1-4", opponent: snap(100) });
    expect(store.getState().goalsDone).toEqual([]);
  });

  it("opponentSign builds the opponent's trail; their cast clears it and is logged by name", () => {
    serverSends("battleStarted", { stageId: "ch1-4", opponent: snap(100) });
    serverSends("opponentSign", { sign: "ox" });
    clock += 300;
    serverSends("opponentSign", { sign: "hare" });
    expect(store.getState().opponentSequence).toEqual(["ox", "hare"]);

    serverSends("castResolved", { playerId: "bot", jutsuId: "chidori", serverTs: 0 });
    expect(store.getState().opponentSequence).toEqual([]);
    expect(store.getState().log[0]).toMatchObject({
      kind: "bad",
      text: "Sasuke Uchiha cast Chidori (Chidori)",
    });
  });

  it("tells the arena which two jutsus fused, for either fighter", () => {
    serverSends("castResolved", { playerId: "me", jutsuId: "fireball", serverTs: 0 });
    const fusedFrom = ["fireball", "wind_blade"];
    serverSends("castResolved", { playerId: "bot", jutsuId: "firestorm", fusedFrom, serverTs: 0 });
    const [single, fused] = store.getState().effects;
    expect(single).toMatchObject({ kind: "cast", jutsuId: "fireball", from: "me" });
    expect(single).not.toHaveProperty("fusedFrom");
    expect(fused).toMatchObject({ kind: "cast", jutsuId: "firestorm", from: "opponent", fusedFrom });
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
    serverSends("hitLanded", {
      byPlayerId: "bot",
      targetId: "me",
      jutsuId: "fireball",
      damage: 16,
      hp: 84,
      knockedOut: false,
      counter: false,
      absorbed: 24,
      dodged: false,
      shieldBroken: false,
    });
    expect(
      store
        .getState()
        .log.map((e) => e.text)
        .reverse(),
    ).toEqual(["Couldn't start the battle: no character selected", "Hit by Fireball Jutsu: -16 HP (blocked 24)"]);
  });
});

describe("bindSocket: timers", () => {
  const state = {
    playerId: "me",
    cooldowns: { fireball: 3000 },
    guards: [{ jutsuId: "earth_wall", left: 70, msLeft: 5000 }],
    fusion: { jutsuId: "fireball", msLeft: 1500 },
    boosted: true,
  };

  it("turns the time left into end times on this computer's clock", () => {
    serverSends("combatState", state);
    expect(store.getState().combat).toEqual({
      cooldowns: { fireball: 4000 }, // clock is at 1000
      guards: [{ jutsuId: "earth_wall", left: 70, endsAt: 6000 }],
      fusion: { jutsuId: "fireball", endsAt: 2500 },
      boosted: true,
    });
  });

  it("keeps the opponent's guards apart, and forgets them when a new battle starts", () => {
    serverSends("combatState", { ...state, playerId: "bot", cooldowns: {}, fusion: null });
    expect(store.getState().opponentGuards).toEqual([{ jutsuId: "earth_wall", left: 70, endsAt: 6000 }]);
    expect(store.getState().combat.guards).toEqual([]);
    serverSends("battleStarted", { stageId: "ch1-4", opponent: null });
    expect(store.getState().opponentGuards).toEqual([]);
  });

  it("warns about an incoming attack until it lands, but not about guards or your own casts", () => {
    store.getState().navigate({ name: "battle", stageId: "ch1-4" });
    serverSends("castResolved", { playerId: "me", jutsuId: "fireball", serverTs: 0 });
    serverSends("castResolved", { playerId: "bot", jutsuId: "clone", serverTs: 0 });
    expect(store.getState().incoming).toBeNull();
    serverSends("castResolved", { playerId: "bot", jutsuId: "chidori", serverTs: 0 });
    expect(store.getState().incoming).toEqual({ jutsuId: "chidori", endsAt: 1000 + HIT_DELAY_MS });
    serverSends("hitLanded", { byPlayerId: "bot", targetId: "me", jutsuId: "chidori", damage: 60 });
    expect(store.getState().incoming).toBeNull();
  });
});

describe("bindSocket: arena effects", () => {
  const cast = (playerId: string) => serverSends("castResolved", { playerId, jutsuId: "kunai_throw", serverTs: 0 });
  const hit = (byPlayerId: string, targetId: string) =>
    serverSends("hitLanded", {
      byPlayerId,
      targetId,
      jutsuId: "kunai_throw",
      damage: 15,
      hp: 85,
      knockedOut: false,
      counter: true,
      absorbed: 0,
      dodged: false,
      shieldBroken: false,
    });

  it("queues the cast, then its hit, during a battle", () => {
    store.getState().navigate({ name: "battle", stageId: "ch1-1" });
    cast("me");
    expect(store.getState().effects).toMatchObject([{ kind: "cast", jutsuId: "kunai_throw", from: "me" }]);
    hit("me", "bot");
    cast("bot");
    hit("bot", "me");
    expect(store.getState().effects.slice(1)).toMatchObject([
      { kind: "hit", from: "me", damage: 15, counter: true, dodged: false },
      { kind: "cast", from: "opponent" },
      { kind: "hit", from: "opponent", damage: 15 },
    ]);
  });

  it("queues nothing in the dojo", () => {
    store.getState().navigate({ name: "dojo" });
    cast("me");
    hit("me", "other");
    expect(store.getState().effects).toEqual([]);
  });
});
