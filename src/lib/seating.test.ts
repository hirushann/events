import { describe, expect, it } from "vitest";
import { autoPosition, bulkTablesSchema, clampToFloor, FLOOR, floorHeight, freeSeats, nextTableName, planSeating, positionSchema, seatDots, tableSchema, tableSize } from "./seating";

describe("seating", () => {
  it("fills the lowest free seats and refuses when the table can't fit everyone", () => {
    expect(freeSeats(4, [1, 3], 2)).toEqual([2, 4]);
    expect(freeSeats(4, [1, 3], 3)).toBeNull();
    expect(freeSeats(2, [], 0)).toEqual([]);
  });

  it("suggests the next table number", () => {
    expect(nextTableName([], "Table")).toBe("Table 1");
    expect(nextTableName(["Table 1", "Head table", "Table 4"], "Table")).toBe("Table 5");
  });

  it("validates tables", () => {
    expect(tableSchema.parse({ name: " Head table ", capacity: "8" })).toEqual({ name: "Head table", capacity: 8, shape: "round" });
    expect(tableSchema.safeParse({ name: "T", capacity: 8, shape: "star" }).success).toBe(false);
    expect(tableSchema.safeParse({ name: "", capacity: 8 }).success).toBe(false);
    expect(tableSchema.safeParse({ name: "T", capacity: 0 }).success).toBe(false);
    expect(tableSchema.safeParse({ name: "T", capacity: 51 }).success).toBe(false);
  });

  it("keeps dragged tables on the floor and on the grid", () => {
    const size = tableSize(10, "round");
    const far = clampToFloor(-500, 9999, size);
    expect(far.x).toBe(20);
    expect(far.y % FLOOR.grid).toBe(0);
    expect(far.y + size.height + 12).toBeLessThanOrEqual(FLOOR.height); // seats included
    expect(clampToFloor(203, 148, size)).toEqual({ x: 200, y: 150 });
    expect(positionSchema.safeParse({ x: 10.5, y: 0 }).success).toBe(false);
    expect(positionSchema.safeParse({ x: FLOOR.width + 1, y: 0 }).success).toBe(false);
  });

  it("places new tables in rows, each fully on the floor", () => {
    for (let i = 0; i < 12; i++) {
      const p = autoPosition(i);
      expect(clampToFloor(p.x, p.y, tableSize(10, "round")), `table ${i}`).toEqual(p);
    }
    expect(autoPosition(0)).not.toEqual(autoPosition(4));
  });

  it("draws one seat per place: around a round table, on both sides of a long one", () => {
    const round = seatDots(8, "round");
    expect(round).toHaveLength(8);
    expect(round[0]).toEqual({ x: tableSize(8, "round").width / 2, y: -12 }); // seat 1 at the top
    const long = seatDots(7, "rect");
    expect(long.filter((d) => d.y < 0)).toHaveLength(4);
    expect(long.filter((d) => d.y > 0)).toHaveLength(3);
    expect(tableSize(20, "rect").width).toBeGreaterThan(tableSize(6, "rect").width);
  });

  it("has room areas without seats, and four table shapes", () => {
    expect(tableSchema.parse({ name: "Stage", capacity: 7, shape: "zone" })).toEqual({ name: "Stage", capacity: 0, shape: "zone" });
    expect(tableSchema.safeParse({ name: "T", capacity: 0, shape: "round" }).success).toBe(false);
    expect(seatDots(0, "zone")).toEqual([]);
    for (const shape of ["round", "square", "rect", "tall"] as const) expect(seatDots(9, shape), shape).toHaveLength(9);
    const tall = tableSize(8, "tall");
    expect(tall.height).toBeGreaterThan(tall.width);
    expect(seatDots(8, "tall").every((d) => d.x < 0 || d.x > tall.width)).toBe(true); // seats on the long sides
    expect(bulkTablesSchema.safeParse({ count: 41, capacity: 10 }).success).toBe(false);
    expect(bulkTablesSchema.safeParse({ count: 5, capacity: 10, shape: "zone" }).success).toBe(false);
  });

  it("grows the floor so every table fits, with a spare row", () => {
    expect(floorHeight([])).toBe(FLOOR.height);
    const far = { ...autoPosition(39), capacity: 10, shape: "round" as const };
    expect(floorHeight([far])).toBeGreaterThan(far.y + tableSize(10, "round").height);
    expect(clampToFloor(far.x, far.y, tableSize(10, "round"), floorHeight([far]))).toEqual({ x: far.x, y: far.y });
  });

  it("seats households automatically: together where they fit, split only when they can't", () => {
    const tables = [
      { id: "a", capacity: 4, taken: [1] },
      { id: "b", capacity: 4, taken: [] },
    ];
    // The family of four takes table b whole; the pair shares table a; the single fills its last seat.
    const plan = planSeating(tables, [["p1", "p2"], ["f1", "f2", "f3", "f4"], ["s1"]]);
    const at = (guest: string) => plan.find((x) => x.guestId === guest)?.tableId;
    expect(["f1", "f2", "f3", "f4"].map(at)).toEqual(["b", "b", "b", "b"]);
    expect([at("p1"), at("p2"), at("s1")]).toEqual(["a", "a", "a"]);
    expect(plan.filter((x) => x.tableId === "a").map((x) => x.number)).toEqual([2, 3, 4]); // seat 1 was taken

    // Five people, no table of five: split across tables rather than left out. A full room leaves the rest waiting.
    const split = planSeating([{ id: "a", capacity: 3, taken: [] }, { id: "b", capacity: 3, taken: [] }], [["1", "2", "3", "4", "5"], ["6", "7"]]);
    expect(split).toHaveLength(6);
    expect(new Set(split.map((x) => `${x.tableId}:${x.number}`)).size).toBe(6);
    expect(planSeating([], [["1"]])).toEqual([]);
  });
});
