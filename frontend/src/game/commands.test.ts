import {
  CHARACTER_BY_ID,
  STAGES,
  JUTSU_BY_ID,
  SEQUENCE_TIMEOUT_MS,
  type Character,
  type Jutsu,
  type Sign,
} from "@naruto/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { createGameStore, type GameStoreApi } from "../store/gameStore";
import { activeCharacter } from "./activeCharacter";
import { createCommands, type Commands, type Emitter } from "./commands";

const character = (id: string) => CHARACTER_BY_ID.get(id) as Character;
const signsOf = (id: string) => (JUTSU_BY_ID.get(id) as Jutsu).signs;

let store: GameStoreApi;
let emitted: { event: string; payload: unknown }[];
let commands: Commands;

beforeEach(() => {
  store = createGameStore();
  emitted = [];
  const socket = {
    emit(event: string, payload: unknown) {
      emitted.push({ event, payload });
    },
  } as unknown as Emitter;
  commands = createCommands(store, socket);
  // Most tests need any character: pretend the whole story is cleared.
  store.getState().setClearedStages(STAGES.map((st) => st.id));
});

const events = () => emitted.map((e) => e.event);
/** Make signs 100 ms apart, starting at t=1000. */
const makeSigns = (signs: readonly Sign[], start = 1000) =>
  signs.forEach((sign, i) => commands.makeSign(sign, start + i * 100));

describe("ensureCharacter", () => {
  it("picks the starter for a player who hasn't chosen anyone", () => {
    store.getState().setClearedStages([]);
    commands.ensureCharacter();
    expect(store.getState().character?.id).toBe("genin");
    expect(emitted).toEqual([{ event: "selectCharacter", payload: { characterId: "genin" } }]);
  });

  it("keeps the character that's already picked", () => {
    commands.selectCharacter(character("naruto"));
    commands.ensureCharacter();
    expect(store.getState().character?.id).toBe("naruto");
    expect(emitted).toHaveLength(1);
  });
});

describe("selectCharacter", () => {
  it("sets the character, tells the server and logs it", () => {
    commands.selectCharacter(character("naruto"));
    expect(store.getState().character?.id).toBe("naruto");
    expect(emitted).toEqual([{ event: "selectCharacter", payload: { characterId: "naruto" } }]);
    expect(store.getState().log[0]?.text).toBe("Playing as Naruto Uzumaki");
  });

  it("clears an in-progress sequence", () => {
    commands.selectCharacter(character("naruto"));
    commands.makeSign("rat", 1000);
    commands.selectCharacter(character("sasuke"));
    expect(store.getState().sequence).toEqual([]);
  });
});

describe("makeSign", () => {
  it("asks for a character first", () => {
    commands.makeSign("rat", 1000);
    expect(emitted).toEqual([]);
    expect(store.getState().log[0]).toMatchObject({ text: "Pick a character first", kind: "bad" });
  });

  it("does nothing while knocked out", () => {
    commands.selectCharacter(character("naruto"));
    store.getState().setSnapshot({
      characterId: "naruto",
      hp: 0,
      maxHp: 120,
      chakra: 0,
      maxChakra: 150,
      knockedOut: true,
      burning: false,
      guards: [],
      lastElement: null,
    });
    emitted = [];
    commands.makeSign("rat", 1000);
    expect(emitted).toEqual([]);
  });

  it("sends each sign and builds the on-screen sequence", () => {
    commands.selectCharacter(character("naruto"));
    emitted = [];
    makeSigns(["rat", "ox"]);
    expect(events()).toEqual(["signLocked", "signLocked"]);
    expect(store.getState().sequence).toEqual(["rat", "ox"]);
  });

  it("requests the cast when a sequence matches, then clears it", () => {
    commands.selectCharacter(character("naruto"));
    emitted = [];
    makeSigns(signsOf("clone"));
    expect(events()).toEqual(["signLocked", "signLocked", "signLocked", "castRequest"]);
    expect(emitted.at(-1)?.payload).toEqual({ jutsuId: "clone" });
    expect(store.getState().sequence).toEqual([]);
  });

  it("only matches jutsus the character can use", () => {
    commands.selectCharacter(character("naruto")); // no fire
    emitted = [];
    makeSigns(signsOf("fireball"));
    expect(events()).not.toContain("castRequest");
  });

  it("starts a new sequence after the timeout", () => {
    commands.selectCharacter(character("naruto"));
    commands.makeSign("rat", 1000);
    commands.makeSign("ox", 1000 + SEQUENCE_TIMEOUT_MS + 1);
    expect(store.getState().sequence).toEqual(["ox"]);
  });
});

describe("character unlocks", () => {
  it("refuses locked characters", () => {
    store.getState().setClearedStages([]);
    emitted = [];
    commands.selectCharacter(character("kakashi"));
    expect(store.getState().character).toBeNull();
    expect(emitted).toEqual([]);
    expect(store.getState().log[0]).toMatchObject({ kind: "bad" });
  });

  it("the starter is always available", () => {
    store.getState().setClearedStages([]);
    commands.selectCharacter(character("genin"));
    expect(store.getState().character?.id).toBe("genin");
  });
});

describe("a borrowed character (practice fights)", () => {
  const fight = (stageId: string) => store.getState().navigate({ name: "battle", stageId });

  it("is who you play in that fight, and only there", () => {
    store.getState().setCharacter(character("genin"));
    expect(activeCharacter(store.getState())?.id).toBe("genin");
    fight("academy-elements");
    expect(activeCharacter(store.getState())?.id).toBe("naruto");
    fight("academy-signs");
    expect(activeCharacter(store.getState())?.id).toBe("genin");
    store.getState().navigate({ name: "academy", lessonId: "elements" });
    expect(activeCharacter(store.getState())?.id).toBe("genin");
    expect(store.getState().character?.id).toBe("genin"); // your own pick never changes
  });

  it("casts their jutsus, not yours", () => {
    store.getState().setCharacter(character("sasuke"));
    fight("academy-elements");
    makeSigns(signsOf("wind_blade"));
    expect(emitted.at(-1)).toEqual({ event: "castRequest", payload: { jutsuId: "wind_blade" } });
    emitted = [];
    makeSigns(signsOf("chidori"), 5000);
    expect(events()).not.toContain("castRequest");
  });
});
