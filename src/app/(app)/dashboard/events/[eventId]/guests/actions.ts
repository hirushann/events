"use server";

import { eventHas } from "@/server/features";
import { refresh } from "next/cache";
import { z } from "zod";
import {
  buildImport,
  bulkSchema,
  householdSchema,
  IMPORT_FIELDS,
  MAX_IMPORT_ROWS,
  type HouseholdData,
  type ImportRow,
} from "@/lib/guests";
import { hasRoom, householdLimit, type Plan } from "@/lib/plans";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { newInviteToken } from "@/server/guest";
import { readSheet } from "@/server/spreadsheet";
import { prototypeMode } from "@/lib/flags";
import { CREDIT_COST, KINDS } from "@/lib/messaging";
import { whatsappAccount } from "@/server/channels";
import { getGuestEvent } from "@/server/guest";
import { inngest, MESSAGES_SEND } from "@/server/jobs";
import { smsProvider } from "@/server/sms";
import { planInfo } from "@/server/settings";

// Guest list changes only affect personal links (?t=), which are looked up per request, so the cached
// guest page (eventTag) doesn't need expiring here.

const access = (eventId: unknown) => requireEventAccess(typeof eventId === "string" ? eventId : "", "COHOST");
const id = z.string().min(1).max(40);

/** Function ids that really belong to this event (drops anything forged from the client). */
async function eventFunctionIds(eventId: string, ids?: string[]) {
  const rows = await db.function.findMany({ where: { eventId, ...(ids && { id: { in: ids } }) }, select: { id: true } });
  return rows.map((r) => r.id);
}

const householdFields = (h: HouseholdData) => ({
  name: h.name,
  phone: h.phone || null,
  email: h.email || null,
  seatCap: h.seatCap,
  plusOne: h.plusOne,
  side: h.side || null,
  tags: h.tags,
});

/** Does the event's plan allow `adding` more households? (Limits: src/lib/plans.ts.) */
async function roomFor(event: { id: string; plan: Plan }, adding: number) {
  const info = await planInfo();
  if (householdLimit(event.plan, info) === null) return true;
  return hasRoom(event.plan, await db.household.count({ where: { eventId: event.id, deletedAt: null } }), adding, info);
}

export async function saveHousehold(eventId: string, householdId: string | null, input: unknown): Promise<Result<{ id: string }>> {
  const { event } = await access(eventId);
  const parsed = householdSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const h = parsed.data;
  const functionIds = await eventFunctionIds(event.id, h.functionIds);

  if (!householdId) {
    if (!(await roomFor(event, 1))) return fail("planLimit");
    const created = await db.household.create({
      data: {
        eventId: event.id,
        inviteToken: newInviteToken(),
        ...householdFields(h),
        guests: { create: h.members.map((m, sortOrder) => ({ name: m.name, sortOrder })) },
        invitations: { create: functionIds.map((functionId) => ({ functionId })) },
      },
      select: { id: true },
    });
    refresh();
    return ok(created);
  }

  const existing = await db.household.findFirst({
    where: { id: householdId, eventId: event.id, deletedAt: null },
    select: { id: true, guests: { where: { deletedAt: null }, select: { id: true } } },
  });
  if (!existing) return fail("notFound");
  const guestIds = new Set(existing.guests.map((g) => g.id));
  const kept = h.members.filter((m) => m.id && guestIds.has(m.id));

  await db.$transaction([
    db.household.update({ where: { id: existing.id }, data: householdFields(h) }),
    // Removed members are soft-deleted so their RSVPs and history stay.
    db.guest.updateMany({
      where: { householdId: existing.id, deletedAt: null, id: { notIn: kept.map((m) => m.id!) } },
      data: { deletedAt: new Date() },
    }),
    ...h.members.map((m, sortOrder) =>
      m.id && guestIds.has(m.id)
        ? db.guest.update({ where: { id: m.id }, data: { name: m.name, sortOrder } })
        : db.guest.create({ data: { householdId: existing.id, name: m.name, sortOrder } }),
    ),
    db.householdFunction.deleteMany({ where: { householdId: existing.id, functionId: { notIn: functionIds } } }),
    db.householdFunction.createMany({
      data: functionIds.map((functionId) => ({ householdId: existing.id, functionId })),
      skipDuplicates: true,
    }),
  ]);
  refresh();
  return ok({ id: existing.id });
}

/** New personal-link token; the old link stops working immediately (findHousehold looks tokens up per request). */
export async function regenerateToken(eventId: string, householdId: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const hid = id.safeParse(householdId);
  if (!hid.success) return invalid(hid.error);
  const { count } = await db.household.updateMany({
    where: { id: hid.data, eventId: event.id, deletedAt: null },
    // A new link has not been sent or opened yet.
    data: { inviteToken: newInviteToken(), tokenRotatedAt: new Date(), sentAt: null, openedAt: null },
  });
  if (!count) return fail("notFound");
  refresh();
  return ok();
}

/**
 * The host sent these households their personal link themselves (WhatsApp button or the send queue), or takes
 * that back. We can't see a wa.me message leave the phone, so "sent" is the host's word for it.
 */
export async function markSent(eventId: string, input: unknown, sent: unknown = true): Promise<Result> {
  const { event } = await access(eventId);
  const ids = z.array(id).min(1).max(2000).safeParse(input);
  if (!ids.success) return invalid(ids.error);
  await db.household.updateMany({
    where: { id: { in: ids.data }, eventId: event.id, deletedAt: null, ...(sent === false ? {} : { sentAt: null }) },
    data: { sentAt: sent === false ? null : new Date() },
  });
  refresh();
  return ok();
}

export async function bulkUpdate(eventId: string, input: unknown): Promise<Result<{ count: number }>> {
  const { event } = await access(eventId);
  const parsed = bulkSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const b = parsed.data;
  const where = { id: { in: b.ids }, eventId: event.id, deletedAt: null };

  if (b.action === "delete") {
    // Soft delete: findHousehold ignores deleted households, so their personal links stop working.
    const { count } = await db.household.updateMany({ where, data: { deletedAt: new Date() } });
    refresh();
    return ok({ count });
  }

  const rows = await db.household.findMany({ where, select: { id: true, tags: true } });
  if (b.action === "invite") {
    if (!(await eventFunctionIds(event.id, [b.functionId])).length) return fail("notFound");
    await db.householdFunction.createMany({
      data: rows.map((r) => ({ householdId: r.id, functionId: b.functionId })),
      skipDuplicates: true,
    });
  } else {
    const tagged = rows.filter((r) => !(r.tags as string[] | null)?.includes(b.tag));
    if (tagged.some((r) => ((r.tags as string[] | null)?.length ?? 0) >= 10)) return fail("tooManyTags");
    await db.$transaction(
      tagged.map((r) => db.household.update({ where: { id: r.id }, data: { tags: [...((r.tags as string[] | null) ?? []), b.tag] } })),
    );
  }
  refresh();
  return ok({ count: rows.length });
}

/** Undo for a bulk delete: the households come back with the same links, if the plan still has room for them. */
export async function restoreHouseholds(eventId: string, input: unknown): Promise<Result<{ count: number }>> {
  const { event } = await access(eventId);
  const ids = z.array(z.string().min(1).max(40)).min(1).max(MAX_IMPORT_ROWS).safeParse(input);
  if (!ids.success) return invalid(ids.error);
  const where = { id: { in: ids.data }, eventId: event.id, deletedAt: { not: null } };
  if (!(await roomFor(event, await db.household.count({ where })))) return fail("planLimit");
  const { count } = await db.household.updateMany({ where, data: { deletedAt: null } });
  refresh();
  return ok({ count });
}

// ─── Import ─────────────────────────────────────────────────────────

const MAX_FILE_BYTES = 900_000; // stays under the 1 MB Server Action body limit

/** Step 1: read an uploaded .csv/.xlsx into rows; the browser does the column mapping. */
export async function readImportFile(eventId: string, formData: FormData): Promise<Result<{ rows: string[][] }>> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "import"))) return fail("planFeature", "file");
  const file = formData.get("file");
  if (!(file instanceof File) || !/\.(csv|xlsx)$/i.test(file.name)) return fail("fileType", "file");
  if (file.size > MAX_FILE_BYTES) return fail("sheetTooLarge", "file");
  let rows: string[][];
  try {
    rows = await readSheet(file);
  } catch {
    return fail("fileUnreadable", "file");
  }
  if (rows.length < 2) return fail("fileEmpty", "file");
  if (rows.length > MAX_IMPORT_ROWS + 1) return fail("tooManyRows", "file");
  return ok({ rows: rows.map((r) => r.map((c) => c.slice(0, 500))) });
}

const importSchema = z.object({
  rows: z.array(z.array(z.string().max(500)).max(100)).min(1).max(MAX_IMPORT_ROWS),
  mapping: z.object(Object.fromEntries(IMPORT_FIELDS.map((f) => [f, z.number().int().min(-1).max(99)])) as Record<
    (typeof IMPORT_FIELDS)[number],
    z.ZodNumber
  >),
  commit: z.boolean(),
});

export type ImportReport = { rows: Omit<ImportRow, "household">[]; created: number };

/** Step 2: validate mapped rows (commit: false → preview), or create the valid, non-duplicate ones (commit: true). */
export async function importHouseholds(eventId: string, input: unknown): Promise<Result<ImportReport>> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "import"))) return fail("planFeature");
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { rows, mapping, commit } = parsed.data;
  if (mapping.name < 0) return fail("mapName", "name");

  const [functions, existing] = await Promise.all([
    db.function.findMany({ where: { eventId: event.id }, select: { id: true, name: true } }),
    db.household.findMany({ where: { eventId: event.id, deletedAt: null, phone: { not: null } }, select: { phone: true } }),
  ]);
  const report = buildImport(rows, mapping, { functions, existingPhones: existing.map((h) => h.phone!) });
  const valid = report.flatMap((r) => (r.household ? [r.household] : []));

  if (commit && valid.length && !(await roomFor(event, valid.length))) return fail("planLimit");
  if (commit && valid.length) {
    // One create per household (nested guests/invitations), in a single transaction: all or nothing.
    await db.$transaction(
      valid.map((h) =>
        db.household.create({
          data: {
            eventId: event.id,
            inviteToken: newInviteToken(),
            ...householdFields(h),
            guests: { create: h.members.map((m, sortOrder) => ({ name: m.name, sortOrder })) },
            invitations: { create: h.functionIds.map((functionId) => ({ functionId })) },
          },
          select: { id: true },
        }),
      ),
    );
    refresh();
  }
  return ok({ rows: report.map(({ line, status, errors }) => ({ line, status, errors })), created: commit ? valid.length : 0 });
}

// ─── WhatsApp invitations ───────────────────────────────────────────

/**
 * Queues WhatsApp invitations (SMS when WhatsApp can't reach a number) for the selected households that have a
 * phone, haven't opted out and weren't invited already. Refuses up front when credits can't cover them all.
 */
export async function sendInvites(eventId: string, input: unknown): Promise<Result<{ queued: number; cost: number }>> {
  const { event } = await access(eventId);
  if (prototypeMode()) return fail("featureOff");
  const ids = z.array(id).min(1).max(2000).safeParse(input);
  if (!ids.success) return invalid(ids.error);
  if (event.status !== "PUBLISHED") return fail("notPublished");
  const [wa, sms] = await Promise.all([whatsappAccount(), smsProvider()]);
  if (!wa && !sms) return fail("messagingNotConnected");
  // The invitation template has the card as its header image.
  if (wa && !(await getGuestEvent(event.slug))?.card) return fail("needsCard");

  const rows = await db.household.findMany({
    where: { id: { in: ids.data }, eventId: event.id, deletedAt: null, optedOutAt: null, phone: { not: null } },
    select: { id: true, messages: { where: { kind: KINDS.invite, status: { not: "FAILED" } }, select: { id: true }, take: 1 } },
  });
  const targets = rows.filter((h) => !h.messages.length).map((h) => h.id);
  if (!targets.length) return fail("noRecipients");
  const cost = targets.length * (wa ? CREDIT_COST.WHATSAPP : CREDIT_COST.SMS);
  if (event.messageCredits < cost) return { ok: false, error: "noCredits", fieldErrors: { credits: String(cost - event.messageCredits) } };

  try {
    await inngest.send({ name: MESSAGES_SEND, data: { eventId: event.id, householdIds: targets, spec: { type: "invite" } } });
  } catch {
    return fail("jobsUnavailable");
  }
  await db.household.updateMany({ where: { id: { in: targets }, eventId: event.id, sentAt: null }, data: { sentAt: new Date() } });
  return ok({ queued: targets.length, cost });
}
