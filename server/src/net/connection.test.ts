import { CHARACTER_BY_ID, JUTSU_BY_ID, type Character, type Jutsu, type PlayerSnapshot } from "@naruto/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DojoRoom } from "../rooms/DojoRoom";
import { fakeIo, fakeSocket } from "../test/fakes";
import { handleConnection } from "./connection";

function connect(id = "p1") {
  const { io, broadcasts } = fakeIo();
  const room = new DojoRoom(io);
  const client = fakeSocket(id);
  handleConnection(client.socket, room, "game-test");
  return { room, client, broadcasts };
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
