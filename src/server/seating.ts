import "server-only";
import { ZONE } from "@/lib/seating";
import { db } from "./db";

/** A function's seating as lists: each table with its seated guests in seat order. Room areas (no seats) are left out. */
export async function loadSeatingChart(eventId: string, functionId: string) {
  const fn = await db.function.findFirst({ where: { id: functionId, eventId }, select: { id: true, name: true, startsAt: true } });
  if (!fn) return null;
  const tables = await db.table.findMany({
    where: { functionId: fn.id, NOT: { shape: ZONE } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      capacity: true,
      seats: {
        where: { guest: { deletedAt: null, household: { deletedAt: null } } },
        orderBy: { number: "asc" },
        select: { number: true, guest: { select: { name: true, isChild: true, household: { select: { name: true } }, rsvps: { where: { functionId: fn.id }, select: { status: true } } } } },
      },
    },
  });
  return {
    function: fn,
    tables: tables.map((tb) => ({
      id: tb.id,
      name: tb.name,
      capacity: tb.capacity,
      guests: tb.seats.flatMap((s) =>
        s.guest ? [{ seat: s.number, name: s.guest.name, isChild: s.guest.isChild, household: s.guest.household.name, status: s.guest.rsvps[0]?.status ?? "PENDING" }] : [],
      ),
    })),
  };
}
export type SeatingChart = NonNullable<Awaited<ReturnType<typeof loadSeatingChart>>>;
