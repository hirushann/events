import "server-only";
import { db } from "./db";

/** Soft delete: renaming the slug takes the guest page offline and frees the slug. Callers then updateTag(eventTag(id)). */
export const softDeletedEvent = (event: { id: string; slug: string }) => ({ deletedAt: new Date(), slug: `${event.slug}--deleted-${event.id}` });

/** The slug a soft-deleted event had before `softDeletedEvent` renamed it (Undo gives it back if it is still free). */
export const slugBeforeDelete = (event: { id: string; slug: string }) => {
  const suffix = `--deleted-${event.id}`;
  return event.slug.endsWith(suffix) ? event.slug.slice(0, -suffix.length) : event.slug;
};

// Callers must have checked access to eventId (requireEventAccess) or derived it from the user's memberships.
export async function rsvpProgress(eventId: string) {
  const guests = { deletedAt: null, household: { eventId, deletedAt: null } };
  const [total, responded, attending] = await Promise.all([
    db.guest.count({ where: guests }),
    db.guest.count({ where: { ...guests, rsvps: { some: { status: { not: "PENDING" as const } } } } }),
    db.guest.count({ where: { ...guests, rsvps: { some: { status: "ATTENDING" as const } } } }),
  ]);
  return { total, responded, attending };
}
