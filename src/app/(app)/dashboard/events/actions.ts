"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import QRCode from "qrcode";
import { z } from "zod";
import type { MemberRole } from "@/generated/prisma/client";
import { isPastDay, zonedToUtc } from "@/lib/datetime";
import { designSchema } from "@/lib/design/schema";
import {
  auspiciousKind,
  CEREMONIES,
  CEREMONY_TYPES,
  createEventSchema,
  DEFAULT_TIMEZONE,
  deadlineSchema,
  functionSchema,
  passwordSchema,
  renameSchema,
  slugInputSchema,
  slugSchema,
} from "@/lib/events";
import { planFits } from "@/lib/plans";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { requireEventAccess, requireUserId } from "@/server/access";
import { db } from "@/server/db";
import { slugBeforeDelete, softDeletedEvent } from "@/server/events";
import { eventLanguages, eventTag, guestUrl, slugTag } from "@/server/guest";
import { hashPassword } from "@/server/password";
import { paymentsEnabled } from "@/server/paymentslk";
import { planInfo } from "@/server/settings";

// After a change guests can see: expire the cached guest page (src/server/guest.ts) and refresh this view.
function changed(eventId: string, ...slugs: string[]) {
  updateTag(eventTag(eventId));
  for (const slug of slugs) updateTag(slugTag(slug));
  refresh();
}

// Action args come straight from the client; a non-string id simply 404s.
const access = (eventId: unknown, minRole: MemberRole) =>
  requireEventAccess(typeof eventId === "string" ? eventId : "", minRole);

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "P2002";

function functionData(fn: z.output<typeof functionSchema>, timeZone: string) {
  const at = (v: string | null) => (v ? zonedToUtc(v, timeZone) : null);
  const { nameSi, nameTa, ...rest } = fn;
  const translations = { ...(nameSi && { si: { name: nameSi } }), ...(nameTa && { ta: { name: nameTa } }) };
  return { ...rest, translations, startsAt: zonedToUtc(fn.startsAt, timeZone), endsAt: at(fn.endsAt), auspiciousAt: at(fn.auspiciousAt) };
}

// ─── Events ─────────────────────────────────────────────────────────

export async function checkSlug(input: unknown): Promise<Result<{ available: boolean }>> {
  await requireUserId();
  const slug = slugSchema.safeParse(input);
  if (!slug.success) return invalid(slug.error);
  const taken = await db.event.findUnique({ where: { slug: slug.data }, select: { id: true } });
  return ok({ available: !taken });
}

export async function createEvent(input: unknown): Promise<Result> {
  const userId = await requireUserId();
  const parsed = createEventSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { type, honorees, function: fn, languages, slug, template: templateKey } = parsed.data;
  // A new event starts today or later. (Editing an old function later stays possible.)
  if (isPastDay(fn.startsAt, DEFAULT_TIMEZONE)) return fail("pastDate", "function.startsAt");
  const ceremony = CEREMONY_TYPES.includes(type) ? (parsed.data.ceremony ?? null) : null;
  // The wizard hides the auspicious time for church, Nikah and registry weddings; drop one left over from a switch.
  const first = { ...fn, auspiciousAt: auspiciousKind(type, ceremony) ? fn.auspiciousAt : null };

  let eventId: string;
  try {
    ({ id: eventId } = await db.event.create({
      data: {
        type,
        ceremony,
        slug,
        title: honorees.join(" & "),
        honorees,
        languages,
        timezone: DEFAULT_TIMEZONE,
        members: { create: { userId, role: "OWNER" } },
        functions: { create: functionData(first, DEFAULT_TIMEZONE) },
      },
      select: { id: true },
    }));
  } catch (e) {
    if (isUniqueViolation(e)) return fail("slugTaken", "slug");
    throw e;
  }
  updateTag(slugTag(slug));
  // Came from "Create your own" on someone's invitation: start from that template, already open in the editor.
  const template = templateKey && (await db.template.findFirst({ where: { key: templateKey, isActive: true } }));
  if (template) {
    const design = await db.design.create({
      data: { eventId, templateId: template.id, format: "card", name: template.name, design: { version: 2, pages: [designSchema.parse(template.design)] } },
      select: { id: true },
    });
    await db.event.update({ where: { id: eventId }, data: { cardDesignId: design.id } });
    redirect(`/dashboard/events/${eventId}/design?d=${design.id}`);
  }
  redirect(`/dashboard/events/${eventId}/design`); // straight to picking the invitation, the fun part
}

export async function renameEvent(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId, "COHOST");
  const parsed = renameSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  await db.event.update({ where: { id: event.id }, data: { title: parsed.data.title } });
  changed(event.id);
  return ok();
}

/** Wedding/engagement ceremony style ("" clears it); it changes how guests see the auspicious time named. */
export async function setCeremony(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId, "COHOST");
  const parsed = z.object({ ceremony: z.union([z.literal(""), z.enum(CEREMONIES)]) }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!CEREMONY_TYPES.includes(event.type)) return fail("invalid");
  await db.event.update({ where: { id: event.id }, data: { ceremony: parsed.data.ceremony || null } });
  changed(event.id);
  return ok();
}

export async function changeSlug(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId, "COHOST");
  const parsed = slugInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    await db.event.update({ where: { id: event.id }, data: { slug: parsed.data.slug } });
  } catch (e) {
    if (isUniqueViolation(e)) return fail("slugTaken", "slug");
    throw e;
  }
  changed(event.id, parsed.data.slug);
  return ok();
}

export async function setEventPassword(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId, "COHOST");
  const parsed = passwordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { password } = parsed.data;
  await db.event.update({
    where: { id: event.id },
    data: { passwordHash: password ? await hashPassword(password) : null },
  });
  changed(event.id);
  return ok();
}

export async function setRsvpDeadline(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId, "COHOST");
  const parsed = deadlineSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const day = parsed.data.rsvpDeadline;
  await db.event.update({
    where: { id: event.id },
    // Open until the end of that day in the event's zone.
    data: { rsvpDeadline: day ? zonedToUtc(`${day}T23:59`, event.timezone) : null },
  });
  changed(event.id);
  return ok();
}

/** Publish (guests can open links, reminders run) or take back to draft (links show "not ready yet"). */
export type Published = { link: string; text: string; qr: string };

/**
 * Publish, or take back to draft. Publishing hands back what the "you're live" screen shows: the guest link,
 * the WhatsApp text in the event's first language, and the link as a QR code.
 */
export async function setPublished(eventId: unknown, input: unknown): Promise<Result<Published | null>> {
  const { event } = await access(eventId, "COHOST");
  const on = z.boolean().safeParse(input);
  if (!on.success) return invalid(on.error);
  if (event.status === "ARCHIVED") return fail("notFound");
  // Free to design and preview; publishing needs a paid plan once payments are switched on.
  if (on.data && paymentsEnabled()) {
    if (event.plan === "FREE") return fail("planRequired");
    // A draft has no household cap, so the list can outgrow the plan bought for it: check again before going live.
    const households = await db.household.count({ where: { eventId: event.id, deletedAt: null } });
    if (!planFits(event.plan, households, await planInfo())) return fail("planOutgrown");
  }
  await db.event.update({ where: { id: event.id }, data: { status: on.data ? "PUBLISHED" : "DRAFT" } });
  changed(event.id);
  if (!on.data) return ok(null);
  const languages = eventLanguages(event);
  const link = guestUrl(event.slug, languages, languages[0]);
  const [t, qr] = await Promise.all([
    getTranslations({ locale: languages[0], namespace: "share" }),
    QRCode.toDataURL(link, { width: 1024, margin: 2, errorCorrectionLevel: "M" }),
  ]);
  return ok({ link, text: t("message", { title: event.title, link }), qr });
}

/** Opt in/out of the daily RSVP summary email. */
export async function setDailySummary(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId, "COHOST");
  const on = z.boolean().safeParse(input);
  if (!on.success) return invalid(on.error);
  await db.event.update({ where: { id: event.id }, data: { dailySummary: on.data } });
  refresh();
  return ok();
}

export async function deleteEvent(eventId: unknown): Promise<Result> {
  const { event } = await access(eventId, "OWNER");
  await db.event.update({ where: { id: event.id }, data: softDeletedEvent(event) });
  updateTag(eventTag(event.id));
  // The events list offers Undo for this id (see <Flash>).
  redirect(`/dashboard/events?flash=deleted&id=${event.id}`);
}

/** Undo for deleteEvent: brings back an event its owner deleted. Deleted events are outside requireEventAccess, so the owner check is made here. */
export async function restoreEvent(eventId: unknown): Promise<Result> {
  const userId = await requireUserId();
  const id = z.string().min(1).max(40).safeParse(eventId);
  if (!id.success) return fail("notFound");
  const event = await db.event.findFirst({
    where: { id: id.data, deletedAt: { not: null }, members: { some: { userId, role: "OWNER" } } },
    select: { id: true, slug: true },
  });
  if (!event) return fail("notFound");
  const slug = slugBeforeDelete(event);
  // Someone may have taken the link meanwhile: then the event comes back with a link of its own to rename in Settings.
  const taken = await db.event.findFirst({ where: { slug, id: { not: event.id } }, select: { id: true } });
  const restored = taken ? `${slug}-${event.id.slice(-6)}` : slug;
  await db.event.update({ where: { id: event.id }, data: { deletedAt: null, slug: restored } });
  changed(event.id, restored);
  return ok();
}

// ─── Functions ──────────────────────────────────────────────────────

export async function createFunction(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId, "COHOST");
  const parsed = functionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (isPastDay(parsed.data.startsAt, event.timezone)) return fail("pastDate", "startsAt");
  const last = await db.function.aggregate({ where: { eventId: event.id }, _max: { sortOrder: true } });
  await db.function.create({
    data: {
      ...functionData(parsed.data, event.timezone),
      eventId: event.id,
      sortOrder: (last._max.sortOrder ?? -1) + 1,
    },
  });
  changed(event.id);
  return ok();
}

export async function updateFunction(eventId: unknown, functionId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId, "COHOST");
  const parsed = functionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  // updateMany so the event scope is part of the WHERE: an id from another event matches nothing.
  const { count } = await db.function.updateMany({
    where: { id: String(functionId), eventId: event.id },
    data: functionData(parsed.data, event.timezone),
  });
  if (!count) return fail("notFound");
  changed(event.id);
  return ok();
}

export async function deleteFunction(eventId: unknown, functionId: unknown): Promise<Result> {
  // Owner only: it permanently deletes the function's replies, seating and check-ins.
  const { event } = await access(eventId, "OWNER");
  const { count } = await db.function.deleteMany({ where: { id: String(functionId), eventId: event.id } });
  if (!count) return fail("notFound");
  changed(event.id);
  return ok();
}

export async function reorderFunctions(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId, "COHOST");
  const ids = z.array(z.string()).max(100).safeParse(input);
  if (!ids.success) return invalid(ids.error);
  const existing = await db.function.findMany({ where: { eventId: event.id }, select: { id: true } });
  const same = ids.data.length === existing.length && new Set(ids.data).size === ids.data.length
    && existing.every((f) => ids.data.includes(f.id));
  if (!same) return fail("notFound"); // list changed elsewhere; refresh and retry
  await db.$transaction(
    ids.data.map((id, sortOrder) => db.function.update({ where: { id, eventId: event.id }, data: { sortOrder } })),
  );
  changed(event.id);
  return ok();
}
