import { CHARACTER_BY_ID, JUTSU_BY_ID, type Character, type Jutsu, type PlayerSnapshot } from "@naruto/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DojoRoom } from "../rooms/DojoRoom";
import { fakeIo, fakeSocket } from "../test/fakes";
import { handleConnection } from "./connection";

function connect(id = "p1") {
  const { io, broadcasts } = fakeIo();
  const room = new DojoRoom(io);
  const client = fakeSocket(id);
  const member = handleConnection(client.socket, room, "game-test");
  return { room, client, broadcasts, member };
}

const signsOf = (id: string) => (JUTSU_BY_ID.get(id) as Jutsu).signs;

afterEach(() => {
  vi.useRealTimers();
});

describe("handleConnection", () => {
  it("greets the client and sends an empty initial state", () => {
    const { client } = connect();
    expect(client.sent("welcome")).toEqual([{ playerId: "p1", serverId: "game-test" }]);
    expect(client.sent<PlayerSnapshot>("stateSync")[0]).toMatchObject({ characterId: null, hp: 0 });
  });

  it("removes the member on disconnect", () => {
    const { room, client } = connect();
    expect(room.size).toBe(1);
    client.send("disconnect", undefined);
    expect(room.size).toBe(0);
  });
});

describe("handlers", () => {
  it("selectCharacter syncs the new character's stats", () => {
    const { client } = connect();
    client.send("selectCharacter", { characterId: "gaara" });
    const gaara = CHARACTER_BY_ID.get("gaara") as Character;
    expect(client.sent<PlayerSnapshot>("stateSync").at(-1)).toMatchObject({
      characterId: "gaara",
      hp: gaara.maxHp,
      chakra: gaara.maxChakra,
    });
  });

  it("selectCharacter ignores non-string ids", () => {
    const { client } = connect();
    const before = client.sent("stateSync").length;
    client.send("selectCharacter", { characterId: 42 });
    expect(client.sent("stateSync")).toHaveLength(before);
  });

  it("signLocked accepts valid signs and ignores unknown ones", () => {
    const { client } = connect();
    client.send("signLocked", { sign: "tiger", clientTs: 0 });
    client.send("signLocked", { sign: "banana", clientTs: 0 });
    expect(client.sent("signAccepted")).toEqual([{ sign: "tiger" }]);
    expect(client.sent("signRejected")).toEqual([]);
  });

  it("signLocked reports rejections", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { client } = connect();
    client.send("signLocked", { sign: "rat", clientTs: 0 });
    client.send("signLocked", { sign: "ox", clientTs: 0 }); // same instant: too fast
    expect(client.sent("signRejected")).toEqual([{ sign: "ox", reason: "too fast" }]);
  });

  it("castRequest rejects with a reason", () => {
    const { client } = connect();
    client.send("castRequest", { jutsuId: "clone" });
    expect(client.sent("castRejected")).toEqual([{ jutsuId: "clone", reason: "no character selected" }]);
  });

  it("a successful castRequest is broadcast through the room", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { client, broadcasts } = connect();
    client.send("selectCharacter", { characterId: "naruto" });
    for (const sign of signsOf("clone")) {
      client.send("signLocked", { sign, clientTs: 0 });
      vi.advanceTimersByTime(100); // stay above the human-speed limit
    }
    client.send("castRequest", { jutsuId: "clone" });
    expect(client.sent("castRejected")).toEqual([]);
    expect(broadcasts.map((b) => b.event)).toEqual(["castResolved"]);
    expect(broadcasts[0]?.payload).toMatchObject({ playerId: "p1", jutsuId: "clone" });
  });
});

describe("battle handlers", () => {
  it("startBattle rejects unknown stages and players without a character", () => {
    const { client } = connect();
    client.send("startBattle", { stageId: "nope" });
    client.send("startBattle", { stageId: "ch1-1" });
    expect(client.sent("battleRejected")).toEqual([
      { stageId: "nope", reason: "unknown stage" },
      { stageId: "ch1-1", reason: "no character selected" },
    ]);
  });

  it("startBattle moves the player into a battle; leaveBattle brings them back", () => {
    vi.useFakeTimers();
    const { room, client, member } = connect();
    client.send("selectCharacter", { characterId: "naruto" });
    client.send("startBattle", { stageId: "ch1-1" });
    expect(client.sent("battleStarted")).toHaveLength(1);
    expect(member.room).not.toBe(room);
    expect(room.size).toBe(0);

    client.send("leaveBattle", undefined);
    expect(member.room).toBe(room);
    expect(room.size).toBe(1);
    client.send("leaveBattle", undefined); // no-op in the lobby
    expect(member.room).toBe(room);
  });

  it("can't switch characters mid-battle", () => {
    vi.useFakeTimers();
    const { client, member } = connect();
    client.send("selectCharacter", { characterId: "naruto" });
    client.send("startBattle", { stageId: "ch1-1" });
    client.send("selectCharacter", { characterId: "gaara" });
    expect(member.player.characterId).toBe("naruto");
    client.send("leaveBattle", undefined);
  });

  it("casting in a battle hits the opponent, not the dojo", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { client, broadcasts } = connect();
    client.send("selectCharacter", { characterId: "naruto" });
    client.send("startBattle", { stageId: "ch1-1" });
    for (const sign of signsOf("wind_blade")) {
      client.send("signLocked", { sign, clientTs: 0 });
      vi.advanceTimersByTime(100);
    }
    client.send("castRequest", { jutsuId: "wind_blade" });
    expect(broadcasts).toEqual([]); // nothing went to the dojo
    expect(client.sent("castResolved")[0]).toMatchObject({ jutsuId: "wind_blade", damage: 25 });
    expect(client.sent<PlayerSnapshot>("opponentState").at(-1)).toMatchObject({ hp: 35 });
    client.send("leaveBattle", undefined);
  });

  it("after a loss, HP stays at 0 until the player leaves the battle, then it's full", () => {
    vi.useFakeTimers();
    const { room, client, member } = connect();
    client.send("selectCharacter", { characterId: "genin" });
    client.send("startBattle", { stageId: "ch1-6" });
    while (!client.sent("battleEnded").length) vi.advanceTimersByTime(100); // stands still vs Kakashi
    expect(client.sent("battleEnded")).toEqual([{ stageId: "ch1-6", won: false }]);

    vi.advanceTimersByTime(1200); // the client shows the final hit
    expect(client.sent<PlayerSnapshot>("stateSync").at(-1)).toMatchObject({ hp: 0 });

    client.send("leaveBattle", undefined);
    expect(member.room).toBe(room);
    expect(client.sent<PlayerSnapshot>("stateSync").at(-1)).toMatchObject({ hp: 100, knockedOut: false });
  });

  it("casting right after a win doesn't hit the dojo", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { client, broadcasts } = connect();
    const cast = (jutsuId: string) => {
      for (const sign of signsOf(jutsuId)) {
        client.send("signLocked", { sign, clientTs: 0 });
        vi.advanceTimersByTime(100);
      }
      client.send("castRequest", { jutsuId });
    };
    client.send("selectCharacter", { characterId: "sasuke" });
    client.send("startBattle", { stageId: "ch1-1" });
    cast("fireball");
    cast("chidori");
    expect(client.sent("battleEnded")).toEqual([{ stageId: "ch1-1", won: true }]);

    cast("kunai_throw");
    expect(broadcasts).toEqual([]);
    client.send("leaveBattle", undefined);
  });

  it("disconnecting mid-battle stops it", () => {
    vi.useFakeTimers();
    const { client, member } = connect();
    client.send("selectCharacter", { characterId: "sasuke" });
    client.send("startBattle", { stageId: "ch1-3" });
    const battleRoom = member.room;
    client.send("disconnect", undefined);
    const before = client.emitted.length;
    vi.advanceTimersByTime(10_000);
    expect(client.emitted.length).toBe(before);
    expect(battleRoom).not.toBe(undefined);
  });
});
