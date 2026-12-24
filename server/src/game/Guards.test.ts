import { JUTSU_BY_ID } from "@naruto/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { Guards } from "./Guards";

let guards: Guards;
beforeEach(() => {
  guards = new Guards();
});
const raise = (id: string, now = 0) => guards.raise(JUTSU_BY_ID.get(id)!, now);

describe("Substitution (dodge)", () => {
  it("dodges one hit completely, whatever its size", () => {
    raise("substitution");
    expect(guards.block(500, "fire", 1000)).toMatchObject({ dodged: true, absorbed: 0 });
    expect(guards.block(15, "none", 1000)).toMatchObject({ dodged: false, absorbed: 0 });
  });

  it("runs out after 1.5 s", () => {
    raise("substitution");
    expect(guards.active(1499)).toEqual(["substitution"]);
    expect(guards.active(1500)).toEqual([]);
    expect(guards.block(40, "fire", 1500).dodged).toBe(false);
  });
});

describe("Clone (decoy)", () => {
  it("takes one hit, up to 30 damage; the rest goes through", () => {
    raise("clone");
    // Used up, but that's its job: only a shield "breaks".
    expect(guards.block(75, "lightning", 7999)).toMatchObject({ dodged: false, absorbed: 30, broke: false });
    expect(guards.active(7999)).toEqual([]);
  });

  it("a cheap Kunai baits it out", () => {
    raise("clone");
    expect(guards.block(15, "none", 100).absorbed).toBe(15);
    expect(guards.block(40, "fire", 200).absorbed).toBe(0);
  });
});

describe("walls (shield)", () => {
  it("Earth Wall absorbs 70 over several hits, for 5 s", () => {
    raise("earth_wall");
    expect(guards.block(40, "fire", 100).absorbed).toBe(40);
    expect(guards.active(100)).toEqual(["earth_wall"]);
    expect(guards.block(40, "fire", 200)).toMatchObject({ absorbed: 30, broke: true });
    expect(guards.active(200)).toEqual([]);

    raise("earth_wall", 1000);
    expect(guards.block(40, "fire", 6000).absorbed).toBe(0); // too late
  });

  it("Water Wall absorbs 50, but twice as much fire", () => {
    raise("water_wall");
    expect(guards.block(80, "lightning", 0).absorbed).toBe(50);
    raise("water_wall");
    expect(guards.block(60, "fire", 0).absorbed).toBe(60); // uses 30 of the 50
    expect(guards.block(60, "none", 0).absorbed).toBe(20);
  });
});

describe("guards together", () => {
  it("a weaker guard never replaces a stronger one", () => {
    expect(raise("earth_wall")).toBeNull();
    expect(raise("clone")).toBe("earth_wall"); // which one stayed instead
    expect(guards.active(0)).toEqual(["earth_wall"]);
  });

  it("compares with what's left of the old guard", () => {
    raise("earth_wall");
    guards.block(60, "none", 0); // 10 left
    raise("clone");
    expect(guards.active(0)).toEqual(["clone"]);
  });

  it("Substitution works next to a wall, and dodges first", () => {
    raise("earth_wall");
    raise("substitution");
    expect(guards.active(0)).toEqual(["earth_wall", "substitution"]);
    expect(guards.block(75, "lightning", 100)).toMatchObject({ dodged: true, absorbed: 0 });
    expect(guards.block(75, "lightning", 200)).toMatchObject({ dodged: false, absorbed: 70 });
  });

  it("clear drops everything", () => {
    raise("earth_wall");
    raise("substitution");
    guards.clear();
    expect(guards.active(0)).toEqual([]);
  });
});
