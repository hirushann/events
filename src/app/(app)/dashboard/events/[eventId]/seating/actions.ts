"use server";

import { eventHas } from "@/server/features";
import { refresh } from "next/cache";
import { z } from "zod";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { bulkTablesSchema, freeSeats, nextTableName, planSeating, positionSchema, tableSchema, ZONE } from "@/lib/seating";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";

// Seating is host-only: guests never see it, so no guest-page cache to expire.
const access = (eventId: unknown) => requireEventAccess(typeof eventId === "string" ? eventId : "", "COHOST");
const id = z.string().min(1).max(40);
const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "P2002";

/** A table of this event, with the numbers of its occupied seats. */
const findTable = (eventId: string, tableId: string) =>
  db.table.findFirst({
    where: { id: tableId, function: { eventId } },
    select: { id: true, functionId: true, capacity: true, seats: { where: { guestId: { not: null } }, select: { number: true, guestId: true } } },
  });

export async function createTable(eventId: unknown, functionId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "seating"))) return fail("planFeature");
  const fid = id.safeParse(functionId);
  const parsed = tableSchema.safeParse(input);
  if (!fid.success) return invalid(fid.error);
  if (!parsed.success) return invalid(parsed.error);
  if (!(await db.function.findFirst({ where: { id: fid.data, eventId: event.id }, select: { id: true } }))) return fail("notFound");
  const last = await db.table.aggregate({ where: { functionId: fid.data }, _max: { sortOrder: true } });
  await db.table.create({ data: { ...parsed.data, functionId: fid.data, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
  refresh();
  return ok();
}

/** Sets up the room in one go: `count` tables of `capacity` seats, named "<prefix> 1", "<prefix> 2"… */
export async function createTables(eventId: unknown, functionId: unknown, input: unknown, prefix: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "seating"))) return fail("planFeature");
  const fid = id.safeParse(functionId);
  const parsed = bulkTablesSchema.safeParse(input);
  const label = z.string().trim().min(1).max(30).safeParse(prefix);
  if (!fid.success) return invalid(fid.error);
  if (!parsed.success) return invalid(parsed.error);
  if (!label.success) return invalid(label.error);
  if (!(await db.function.findFirst({ where: { id: fid.data, eventId: event.id }, select: { id: true } }))) return fail("notFound");
  const existing = await db.table.findMany({ where: { functionId: fid.data }, select: { name: true, sortOrder: true } });
  if (existing.length + parsed.data.count > 80) return fail("tooMany");
  const names = existing.map((tb) => tb.name);
  const first = Math.max(-1, ...existing.map((tb) => tb.sortOrder)) + 1;
  const data = Array.from({ length: parsed.data.count }, (_, i) => {
    const name = nextTableName(names, label.data);
    names.push(name);
    return { name, capacity: parsed.data.capacity, shape: parsed.data.shape, functionId: fid.data, sortOrder: first + i };
  });
  await db.table.createMany({ data });
  refresh();
  return ok();
}

/** Seats everyone still waiting (invited to the function, not declined), keeping households together. */
export async function autoSeat(eventId: unknown, functionId: unknown): Promise<Result<{ seated: number; left: number }>> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "seating"))) return fail("planFeature");
  const fid = id.safeParse(functionId);
  if (!fid.success) return invalid(fid.error);
  const [tables, guests] = await Promise.all([
    db.table.findMany({
      where: { functionId: fid.data, function: { eventId: event.id }, shape: { not: ZONE } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, capacity: true, seats: { where: { guestId: { not: null } }, select: { number: true } } },
    }),
    db.guest.findMany({
      where: {
        deletedAt: null,
        household: { eventId: event.id, deletedAt: null, invitations: { some: { functionId: fid.data } } },
        seats: { none: { table: { functionId: fid.data } } },
        rsvps: { none: { functionId: fid.data, status: "DECLINED" } },
      },
      orderBy: [{ household: { name: "asc" } }, { sortOrder: "asc" }],
      select: { id: true, householdId: true },
    }),
  ]);
  const households = [...Map.groupBy(guests, (g) => g.householdId).values()].map((members) => members.map((g) => g.id));
  const plan = planSeating(tables.map((tb) => ({ id: tb.id, capacity: tb.capacity, taken: tb.seats.map((s) => s.number) })), households);
  try {
    if (plan.length) await db.seat.createMany({ data: plan });
  } catch (e) {
    if (isUniqueViolation(e)) return fail("notFound"); // a co-host seated someone at the same moment
    throw e;
  }
  refresh();
  return ok({ seated: plan.length, left: guests.length - plan.length });
}

/** Empties every table of the function (the tables and the layout stay). */
export async function clearSeats(eventId: unknown, functionId: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "seating"))) return fail("planFeature");
  const fid = id.safeParse(functionId);
  if (!fid.success) return invalid(fid.error);
  await db.seat.deleteMany({ where: { table: { functionId: fid.data, function: { eventId: event.id } } } });
  refresh();
  return ok();
}

export async function updateTable(eventId: unknown, tableId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "seating"))) return fail("planFeature");
  const tid = id.safeParse(tableId);
  const parsed = tableSchema.safeParse(input);
  if (!tid.success) return invalid(tid.error);
  if (!parsed.success) return invalid(parsed.error);
  const table = await findTable(event.id, tid.data);
  if (!table) return fail("notFound");
  // Shrinking must not strand anyone: seats above the new capacity would be invisible.
  if (table.seats.some((s) => s.number > parsed.data.capacity)) return fail("capacityBelowSeated", "capacity");
  await db.table.update({ where: { id: table.id }, data: parsed.data });
  refresh();
  return ok();
}

/** Saves where a table was dragged to on the floor plan. */
export async function moveTable(eventId: unknown, tableId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "seating"))) return fail("planFeature");
  const tid = id.safeParse(tableId);
  const parsed = positionSchema.safeParse(input);
  if (!tid.success) return invalid(tid.error);
  if (!parsed.success) return invalid(parsed.error);
  const { count } = await db.table.updateMany({ where: { id: tid.data, function: { eventId: event.id } }, data: parsed.data });
  if (!count) return fail("notFound");
  refresh();
  return ok();
}

export async function deleteTable(eventId: unknown, tableId: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "seating"))) return fail("planFeature");
  const tid = id.safeParse(tableId);
  if (!tid.success) return invalid(tid.error);
  // Seats cascade; their guests go back to "not seated".
  await db.table.deleteMany({ where: { id: tid.data, function: { eventId: event.id } } });
  refresh();
  return ok();
}

/** Seats guests at a table, moving them off any other table of the same function. */
export async function seatGuests(eventId: unknown, tableId: unknown, guestIds: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "seating"))) return fail("planFeature");
  const tid = id.safeParse(tableId);
  const gids = z.array(id).min(1).max(100).safeParse(guestIds);
  if (!tid.success) return invalid(tid.error);
  if (!gids.success) return invalid(gids.error);
  const table = await findTable(event.id, tid.data);
  if (!table) return fail("notFound");
  const wanted = [...new Set(gids.data)];
  // Only guests of this event who are invited to this function.
  const guests = await db.guest.findMany({
    where: { id: { in: wanted }, deletedAt: null, household: { eventId: event.id, deletedAt: null, invitations: { some: { functionId: table.functionId } } } },
    select: { id: true },
  });
  if (guests.length !== wanted.length) return fail("notFound");

  const taken = table.seats.filter((s) => !wanted.includes(s.guestId!)).map((s) => s.number);
  const numbers = freeSeats(table.capacity, taken, wanted.length);
  if (!numbers) return fail("tableFull");
  try {
    await db.$transaction([
      db.seat.deleteMany({ where: { guestId: { in: wanted }, table: { functionId: table.functionId } } }),
      db.seat.createMany({ data: wanted.map((guestId, i) => ({ tableId: table.id, number: numbers[i], guestId })) }),
    ]);
  } catch (e) {
    if (isUniqueViolation(e)) return fail("notFound"); // a co-host filled the same seat a moment ago
    throw e;
  }
  refresh();
  return ok();
}

export async function unseatGuest(eventId: unknown, seatId: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "seating"))) return fail("planFeature");
  const sid = id.safeParse(seatId);
  if (!sid.success) return invalid(sid.error);
  await db.seat.deleteMany({ where: { id: sid.data, table: { function: { eventId: event.id } } } });
  refresh();
  return ok();
}
