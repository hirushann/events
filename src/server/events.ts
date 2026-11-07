import "server-only";
import { db } from "./db";

// Callers must have checked access to eventId (requireEventAccess) or derived it from the user's memberships.
export async function rsvpProgress(eventId: string) {
  const guests = { deletedAt: null, household: { eventId, deletedAt: null } };
  const [total, responded] = await Promise.all([
    db.guest.count({ where: guests }),
    db.guest.count({ where: { ...guests, rsvps: { some: { status: { not: "PENDING" as const } } } } }),
  ]);
  return { total, responded };
}
