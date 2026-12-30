import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
const requireEventAccess = vi.fn();
vi.mock("@/server/access", () => ({ requireEventAccess }));
const eventHas = vi.fn(async () => true);
vi.mock("@/server/features", () => ({ eventHas }));
const db = {
  function: { findFirst: vi.fn() },
  table: { findFirst: vi.fn(), findMany: vi.fn(), aggregate: vi.fn(), create: vi.fn(), createMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
  guest: { findMany: vi.fn() },
  seat: { deleteMany: vi.fn((a) => ["delete", a]), createMany: vi.fn((a) => ["create", a]) },
  $transaction: vi.fn(),
};
vi.mock("@/server/db", () => ({ db }));

const actions = await import("./actions");
const table = (seats: { number: number; guestId: string }[], capacity = 4) => ({ id: "t1", functionId: "f1", capacity, seats });

beforeEach(() => {
  vi.clearAllMocks();
  requireEventAccess.mockResolvedValue({ event: { id: "e1", plan: "ESSENTIAL" }, role: "COHOST" });
  eventHas.mockResolvedValue(true);
});

describe("tables", () => {
  it("creates a table on a function of this event, as COHOST", async () => {
    db.function.findFirst.mockResolvedValue({ id: "f1" });
    db.table.aggregate.mockResolvedValue({ _max: { sortOrder: 2 } });
    await expect(actions.createTable("e1", "f1", { name: "Table 1", capacity: "10" })).resolves.toMatchObject({ ok: true });
    expect(requireEventAccess).toHaveBeenCalledWith("e1", "COHOST");
    expect(db.function.findFirst).toHaveBeenCalledWith({ where: { id: "f1", eventId: "e1" }, select: { id: true } });
    expect(db.table.create).toHaveBeenCalledWith({ data: { name: "Table 1", capacity: 10, shape: "round", functionId: "f1", sortOrder: 3 } });
  });

  it("rejects a function from another event", async () => {
    db.function.findFirst.mockResolvedValue(null);
    await expect(actions.createTable("e1", "f9", { name: "T", capacity: 4 })).resolves.toMatchObject({ ok: false, error: "notFound" });
    expect(db.table.create).not.toHaveBeenCalled();
  });

  it("won't shrink a table below an occupied seat", async () => {
    db.table.findFirst.mockResolvedValue(table([{ number: 4, guestId: "g1" }]));
    await expect(actions.updateTable("e1", "t1", { name: "T", capacity: 3 })).resolves.toMatchObject({ ok: false, error: "capacityBelowSeated" });
    await expect(actions.updateTable("e1", "t1", { name: "T", capacity: 4 })).resolves.toMatchObject({ ok: true });
  });

  it("saves where a table was dragged, only within this event and on the floor", async () => {
    db.table.updateMany.mockResolvedValue({ count: 1 });
    await expect(actions.moveTable("e1", "t1", { x: 200, y: 150 })).resolves.toMatchObject({ ok: true });
    expect(db.table.updateMany).toHaveBeenCalledWith({ where: { id: "t1", function: { eventId: "e1" } }, data: { x: 200, y: 150 } });
    await expect(actions.moveTable("e1", "t1", { x: -5, y: 150 })).resolves.toMatchObject({ ok: false });
    db.table.updateMany.mockResolvedValue({ count: 0 });
    await expect(actions.moveTable("e1", "other", { x: 0, y: 0 })).resolves.toMatchObject({ ok: false, error: "notFound" });
  });

  it("deletes only tables of this event", async () => {
    await actions.deleteTable("e1", "t1");
    expect(db.table.deleteMany).toHaveBeenCalledWith({ where: { id: "t1", function: { eventId: "e1" } } });
  });
});

describe("seatGuests", () => {
  it("seats guests in the free seats and moves them off other tables of the function", async () => {
    db.table.findFirst.mockResolvedValue(table([{ number: 1, guestId: "gx" }]));
    db.guest.findMany.mockResolvedValue([{ id: "g1" }, { id: "g2" }]);
    await expect(actions.seatGuests("e1", "t1", ["g1", "g2", "g1"])).resolves.toMatchObject({ ok: true });
    expect(db.seat.deleteMany).toHaveBeenCalledWith({ where: { guestId: { in: ["g1", "g2"] }, table: { functionId: "f1" } } });
    expect(db.seat.createMany).toHaveBeenCalledWith({
      data: [
        { tableId: "t1", number: 2, guestId: "g1" },
        { tableId: "t1", number: 3, guestId: "g2" },
      ],
    });
  });

  it("refuses when the table is full, counting guests already there as movable", async () => {
    db.table.findFirst.mockResolvedValue(table([{ number: 1, guestId: "g1" }, { number: 2, guestId: "gx" }], 2));
    db.guest.findMany.mockResolvedValue([{ id: "g1" }]);
    await expect(actions.seatGuests("e1", "t1", ["g1"])).resolves.toMatchObject({ ok: true });
    db.guest.findMany.mockResolvedValue([{ id: "g2" }]);
    await expect(actions.seatGuests("e1", "t1", ["g2"])).resolves.toMatchObject({ ok: false, error: "tableFull" });
  });

  it("only seats guests of this event invited to the function", async () => {
    db.table.findFirst.mockResolvedValue(table([]));
    db.guest.findMany.mockResolvedValue([]);
    await expect(actions.seatGuests("e1", "t1", ["other"])).resolves.toMatchObject({ ok: false, error: "notFound" });
    expect(db.guest.findMany.mock.calls[0][0].where.household).toEqual({ eventId: "e1", deletedAt: null, invitations: { some: { functionId: "f1" } } });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("reports a seat taken at the same moment instead of throwing", async () => {
    db.table.findFirst.mockResolvedValue(table([]));
    db.guest.findMany.mockResolvedValue([{ id: "g1" }]);
    db.$transaction.mockRejectedValueOnce(Object.assign(new Error("unique"), { code: "P2002" }));
    await expect(actions.seatGuests("e1", "t1", ["g1"])).resolves.toMatchObject({ ok: false, error: "notFound" });
  });

  it("unseats only within this event", async () => {
    await actions.unseatGuest("e1", "s1");
    expect(db.seat.deleteMany).toHaveBeenCalledWith({ where: { id: "s1", table: { function: { eventId: "e1" } } } });
  });
});

describe("quick setup and auto-seat", () => {
  it("creates the room's tables in one go, numbered after the existing ones", async () => {
    db.function.findFirst.mockResolvedValue({ id: "f1" });
    db.table.findMany.mockResolvedValue([{ name: "Table 1", sortOrder: 0 }, { name: "Stage", sortOrder: 1 }]);
    await expect(actions.createTables("e1", "f1", { count: 2, capacity: 8 }, "Table")).resolves.toMatchObject({ ok: true });
    expect(db.table.createMany).toHaveBeenCalledWith({
      data: [
        { name: "Table 2", capacity: 8, shape: "round", functionId: "f1", sortOrder: 2 },
        { name: "Table 3", capacity: 8, shape: "round", functionId: "f1", sortOrder: 3 },
      ],
    });
    db.function.findFirst.mockResolvedValue(null);
    await expect(actions.createTables("e1", "f9", { count: 2, capacity: 8 }, "Table")).resolves.toMatchObject({ ok: false, error: "notFound" });
  });

  it("seats waiting guests of this event, by household, and reports who is left", async () => {
    db.table.findMany.mockResolvedValue([{ id: "t1", capacity: 2, seats: [] }]);
    db.guest.findMany.mockResolvedValue([
      { id: "g1", householdId: "h1" },
      { id: "g2", householdId: "h1" },
      { id: "g3", householdId: "h2" },
    ]);
    await expect(actions.autoSeat("e1", "f1")).resolves.toEqual({ ok: true, data: { seated: 2, left: 1 } });
    expect(db.seat.createMany).toHaveBeenCalledWith({
      data: [
        { tableId: "t1", number: 1, guestId: "g1" },
        { tableId: "t1", number: 2, guestId: "g2" },
      ],
    });
    expect(db.table.findMany.mock.calls[0][0].where).toMatchObject({ functionId: "f1", function: { eventId: "e1" } });
    expect(db.guest.findMany.mock.calls[0][0].where.household).toMatchObject({ eventId: "e1" });
  });

  it("empties tables only within this event", async () => {
    await actions.clearSeats("e1", "f1");
    expect(db.seat.deleteMany).toHaveBeenCalledWith({ where: { table: { functionId: "f1", function: { eventId: "e1" } } } });
  });
});

describe("seating on a plan without it", () => {
  it("refuses every change and touches nothing", async () => {
    eventHas.mockResolvedValue(false);
    const calls = [actions.createTable("e1", "f1", { name: "A", capacity: 8 }), actions.autoSeat("e1", "f1"), actions.clearSeats("e1", "f1"), actions.deleteTable("e1", "t1"), actions.seatGuests("e1", "t1", ["g1"]), actions.unseatGuest("e1", "s1")];
    for (const call of calls) await expect(call).resolves.toMatchObject({ ok: false, error: "planFeature" });
    expect(eventHas).toHaveBeenCalledWith("ESSENTIAL", "seating");
    for (const m of [db.table.create, db.table.deleteMany, db.seat.deleteMany, db.seat.createMany, db.$transaction]) expect(m).not.toHaveBeenCalled();
  });
});
