import {
  CHARACTER_BY_ID,
  COUNTER_MULTIPLIER,
  HIT_DELAY_MS,
  JUTSU_BY_ID,
  type Character,
  type Jutsu,
  type PlayerSnapshot,
} from "@naruto/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeIo, fakeMember } from "../test/fakes";
import { DojoRoom } from "./DojoRoom";

const jutsu = (id: string) => JUTSU_BY_ID.get(id) as Jutsu;
const character = (id: string) => CHARACTER_BY_ID.get(id) as Character;

function setup() {
  const { io, broadcasts } = fakeIo();
  const room = new DojoRoom(io, 250);
  const { member: ma, client: a } = fakeMember(room, "a");
  const { member: mb, client: b } = fakeMember(room, "b");
  return { room, broadcasts, a, b, ma, mb };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("DojoRoom", () => {
  it("adds sockets to the dojo room and tracks members", () => {
    const { room, a, b, ma } = setup();
    expect(a.rooms).toEqual(["dojo"]);
    expect(b.rooms).toEqual(["dojo"]);
    expect(room.size).toBe(2);
    room.remove(ma);
    expect(room.size).toBe(1);
    expect(a.rooms).toEqual([]);
  });

  it("applies counters per target", () => {
    const { room, b, ma, mb } = setup();
    ma.player.selectCharacter("kakashi", 0);
    mb.player.selectCharacter("kakashi", 0);
    // b used wind last (Wind Blade) → a's fire counters it (×1.5)
    for (const [i, s] of jutsu("wind_blade").signs.entries()) mb.player.addSign(s, i * 100);
    mb.player.cast("wind_blade", 400);
    room.onCast(ma, { ok: true, jutsu: jutsu("fireball") }, 500);
    room.landHits(500 + HIT_DELAY_MS);
    expect(b.sent("hitLanded")[0]).toMatchObject({
      damage: Math.round(jutsu("fireball").power * COUNTER_MULTIPLIER),
      counter: true,
      dodged: false,
    });
  });

  it("onCast broadcasts to the room at once, then damages every other member", () => {
    const { room, broadcasts, a, b, ma, mb } = setup();
    ma.player.selectCharacter("sasuke", 0);
    mb.player.selectCharacter("naruto", 0);

    room.onCast(ma, { ok: true, jutsu: jutsu("fireball") }, 0);

    expect(broadcasts).toEqual([
      {
        room: "dojo",
        event: "castResolved",
        payload: { playerId: "a", jutsuId: "fireball", fusedFrom: undefined, serverTs: 0 },
      },
    ]);
    expect(b.sent("hitLanded")).toEqual([]); // still in the air

    room.landHits(HIT_DELAY_MS);
    expect(b.sent("hitLanded")).toEqual([
      {
        byPlayerId: "a",
        targetId: "b",
        jutsuId: "fireball",
        damage: jutsu("fireball").power,
        hp: character("naruto").maxHp - jutsu("fireball").power,
        knockedOut: false,
        counter: false,
        absorbed: 0,
        dodged: false,
        shieldBroken: false,
      },
    ]);
    expect(b.sent("stateSync")).toHaveLength(1); // forced sync after the hit
    expect(a.sent("hitLanded")).toEqual(b.sent("hitLanded")); // the caster hears about it too, but is not hit
    expect(ma.player.snapshot(HIT_DELAY_MS).hp).toBe(character("sasuke").maxHp);
  });

  it("skips members without a character", () => {
    const { room, b, ma } = setup();
    ma.player.selectCharacter("sasuke", 0);
    room.onCast(ma, { ok: true, jutsu: jutsu("fireball") }, 0);
    room.landHits(HIT_DELAY_MS);
    expect(b.sent("hitLanded")).toEqual([]);
  });

  it("leaving the dojo cancels hits on the way, and joining late doesn't catch one", () => {
    const { room, a, b, ma, mb } = setup();
    ma.player.selectCharacter("sasuke", 0);
    mb.player.selectCharacter("naruto", 0);
    room.onCast(ma, { ok: true, jutsu: jutsu("fireball") }, 0);
    room.remove(mb);
    room.add(mb); // back before it would have landed
    const { member: late, client: c } = fakeMember(room, "c");
    late.player.selectCharacter("naruto", 0);
    room.landHits(HIT_DELAY_MS);
    for (const client of [a, b, c]) expect(client.sent("hitLanded")).toEqual([]);
  });

  it("reports knockouts", () => {
    const { room, b, ma, mb } = setup();
    ma.player.selectCharacter("naruto", 0);
    mb.player.selectCharacter("kakashi", 0);
    mb.player.takeDamage(character("kakashi").maxHp - 10, 0);
    room.onCast(ma, { ok: true, jutsu: jutsu("rasenshuriken") }, 0);
    room.landHits(HIT_DELAY_MS);
    expect(b.sent("hitLanded")[0]).toMatchObject({ hp: 0, knockedOut: true });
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
