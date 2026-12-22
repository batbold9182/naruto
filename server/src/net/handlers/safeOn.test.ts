import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DojoRoom } from "../../rooms/DojoRoom";
import { fakeIo, fakeSocket } from "../../test/fakes";
import { handleConnection } from "../connection";
import { safeOn } from "./safeOn";

const EVENTS = ["selectCharacter", "signLocked", "castRequest", "startBattle", "leaveBattle", "devCheats"];
const BAD_PAYLOADS: [string, unknown][] = [
  ["nothing", undefined],
  ["null", null],
  ["text", "hello"],
  ["a number", 42],
  ["an empty object", {}],
  ["wrong field types", { characterId: {}, sign: [], jutsuId: {}, stageId: null }],
];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("malformed messages", () => {
  for (const event of EVENTS) {
    it.each(BAD_PAYLOADS)(`${event} with %s doesn't throw, and the player can carry on`, (_name, payload) => {
      const client = fakeSocket("p1");
      const member = handleConnection(client.socket, new DojoRoom(fakeIo().io), "test", true);

      expect(() => client.send(event, payload)).not.toThrow();
      // Rejected by the handler's own checks, not by the catch-all.
      expect(console.error).not.toHaveBeenCalled();

      client.send("selectCharacter", { characterId: "naruto" });
      expect(member.player.characterId).toBe("naruto");
    });
  }
});

describe("safeOn", () => {
  it("logs an error thrown by a handler instead of letting it crash the server", () => {
    const client = fakeSocket("p1");
    safeOn(client.socket, "leaveBattle", () => {
      throw new Error("boom");
    });
    expect(() => client.send("leaveBattle", undefined)).not.toThrow();
    expect(console.error).toHaveBeenCalledOnce();
  });
});
