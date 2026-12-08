import "server-only";
import { placeholderData } from "@/lib/design/data";
import { designDocSchema, type Design } from "@/lib/design/schema";
import { db } from "./db";
import { prototypeMode } from "@/lib/flags";
import { storageConfigured } from "./storage";

/** Background removal is off unless FEATURE_BG_REMOVAL=1 with a remove.bg key and R2 storage for the result. */
export const bgRemovalEnabled = () =>
  !prototypeMode() && process.env.FEATURE_BG_REMOVAL === "1" && !!process.env.REMOVE_BG_API_KEY && storageConfigured();

// `event` must come from requireEventAccess.
type AccessibleEvent = { id: string; title: string; honorees: unknown; timezone: string; cardDesignId: string | null };

/** The invitation card guests see: the one the host picked, else (none picked, or it was deleted) the newest card. */
export async function findCardDesign(event: { id: string; cardDesignId: string | null }) {
  const picked = event.cardDesignId && (await db.design.findFirst({ where: { id: event.cardDesignId, eventId: event.id } }));
  return picked || db.design.findFirst({ where: { eventId: event.id, format: "card" }, orderBy: { createdAt: "desc" } });
}

/** Placeholder values for the event (first function), per design language. */
export async function eventDataFor(event: AccessibleEvent) {
  const fn = await db.function.findFirst({ where: { eventId: event.id }, orderBy: [{ sortOrder: "asc" }, { startsAt: "asc" }] });
  return (language: Design["language"]) => placeholderData(event, fn ?? undefined, language);
}

/**
 * One of the event's designs (by id), or its invitation card (findCardDesign).
 * Returns the row, the parsed document and the placeholder values for its language.
 */
export async function loadEventDesign(event: AccessibleEvent, designId?: string | null) {
  const [row, dataFor] = await Promise.all([
    designId
      ? db.design.findFirst({ where: { id: designId, eventId: event.id } })
      : findCardDesign(event),
    eventDataFor(event),
  ]);
  if (!row) return null;
  const doc = designDocSchema.parse(row.design);
  return { row, doc, design: doc.pages[0], data: dataFor(doc.pages[0].language) };
}
