import { CHARACTER_BY_ID, JUTSU_BY_ID, type Character, type Jutsu, type PlayerSnapshot } from "@naruto/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeIo, fakeSocket } from "../test/fakes";
import { DojoRoom } from "./DojoRoom";

const jutsu = (id: string) => JUTSU_BY_ID.get(id) as Jutsu;
const character = (id: string) => CHARACTER_BY_ID.get(id) as Character;

function setup() {
  const { io, broadcasts } = fakeIo();
  const room = new DojoRoom(io, 250);
  const a = fakeSocket("a");
  const b = fakeSocket("b");
  const ma = room.join(a.socket);
  const mb = room.join(b.socket);
  return { room, broadcasts, a, b, ma, mb };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("DojoRoom", () => {
  it("joins sockets to the dojo room and tracks members", () => {
    const { room, a, b } = setup();
    expect(a.rooms).toEqual(["dojo"]);
    expect(b.rooms).toEqual(["dojo"]);
    expect(room.size).toBe(2);
    room.leave("a");
    expect(room.size).toBe(1);
  });

  it("onCast broadcasts to the room and damages every other member", () => {
    const { room, broadcasts, a, b, ma, mb } = setup();
    ma.player.selectCharacter("sasuke", 0);
    mb.player.selectCharacter("naruto", 0);

    room.onCast(ma, { ok: true, jutsu: jutsu("fireball") }, 0);

    expect(broadcasts).toEqual([
      {
        room: "dojo",
        event: "castResolved",
        payload: { playerId: "a", jutsuId: "fireball", fusedFrom: undefined, damage: 40, serverTs: 0 },
      },
    ]);
    expect(b.sent("damaged")).toEqual([
      { byPlayerId: "a", jutsuId: "fireball", damage: 40, hp: character("naruto").maxHp - 40, knockedOut: false },
    ]);
    expect(b.sent("stateSync")).toHaveLength(1); // forced sync after the hit
    expect(a.sent("damaged")).toEqual([]); // the caster is not hit
  });

  it("skips members without a character", () => {
    const { room, b, ma } = setup();
    ma.player.selectCharacter("sasuke", 0);
    room.onCast(ma, { ok: true, jutsu: jutsu("fireball") }, 0);
    expect(b.sent("damaged")).toEqual([]);
  });

  it("reports knockouts", () => {
    const { room, b, ma, mb } = setup();
    ma.player.selectCharacter("naruto", 0);
    mb.player.selectCharacter("kakashi", 0);
    room.onCast(ma, { ok: true, jutsu: jutsu("rasenshuriken") }, 0); // 110 damage vs 100 HP
    expect(b.sent("damaged")[0]).toMatchObject({ hp: 0, knockedOut: true });
  });

  it("sync skips unchanged snapshots unless forced", () => {
    const { room, a, ma } = setup();
    room.sync(ma);
    room.sync(ma);
    expect(a.sent("stateSync")).toHaveLength(1);
    room.sync(ma, true);
    expect(a.sent("stateSync")).toHaveLength(2);
  });

  it("the regen tick pushes changes on its interval", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { room, a, ma } = setup();
    ma.player.selectCharacter("sasuke", 0);
    ma.player.takeDamage(30, 0);
    room.start();

    vi.advanceTimersByTime(250);
    expect(a.sent("stateSync")).toHaveLength(1);

    vi.advanceTimersByTime(2000); // HP regenerates, so new snapshots go out
    const snaps = a.sent<PlayerSnapshot>("stateSync");
    expect(snaps.length).toBeGreaterThan(1);
    expect(snaps.at(-1)!.hp).toBeGreaterThan(70);
    room.stop();
  });
});
