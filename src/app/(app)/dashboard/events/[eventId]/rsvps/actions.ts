"use server";

import { eventHas } from "@/server/features";
import { refresh, updateTag } from "next/cache";
import { after } from "next/server";
import { prototypeMode } from "@/lib/flags";
import { z } from "zod";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { reminderDaysSchema } from "@/lib/reminders";
import { questionSchema } from "@/lib/rsvp";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { eventTag } from "@/server/guest";
import { inngest, REMINDERS_NOW } from "@/server/jobs";
import { sendReminders } from "@/server/reminders";

// Questions are read per request on the guest page (src/server/rsvp.ts), so only openRsvp needs the cache expired.
const access = (eventId: unknown) => requireEventAccess(typeof eventId === "string" ? eventId : "", "COHOST");
const id = z.string().min(1).max(40);
/** Message.kind for a reminder the host sent by hand from WhatsApp. */
const WHATSAPP_REMINDER = "reminder:whatsapp";

export async function setOpenRsvp(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const on = z.boolean().safeParse(input);
  if (!on.success) return invalid(on.error);
  await db.event.update({ where: { id: event.id }, data: { openRsvp: on.data } });
  updateTag(eventTag(event.id));
  refresh();
  return ok();
}

export async function saveQuestion(eventId: unknown, questionId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const parsed = questionSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { functionId, ...q } = parsed.data;
  if (functionId && !(await db.function.findFirst({ where: { id: functionId, eventId: event.id }, select: { id: true } }))) {
    return fail("notFound", "functionId");
  }
  const data = { ...q, functionId: functionId || null };

  if (questionId === null) {
    const last = await db.question.aggregate({ where: { eventId: event.id }, _max: { sortOrder: true } });
    await db.question.create({ data: { ...data, eventId: event.id, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
  } else {
    const qid = id.safeParse(questionId);
    if (!qid.success) return invalid(qid.error);
    const { count } = await db.question.updateMany({ where: { id: qid.data, eventId: event.id }, data });
    if (!count) return fail("notFound");
  }
  refresh();
  return ok();
}

export async function deleteQuestion(eventId: unknown, questionId: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const qid = id.safeParse(questionId);
  if (!qid.success) return invalid(qid.error);
  // Old answers stay in RSVP/Guest JSON under the id; they just stop showing.
  await db.question.deleteMany({ where: { id: qid.data, eventId: event.id } });
  refresh();
  return ok();
}

export async function reorderQuestions(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const ids = z.array(id).max(100).safeParse(input);
  if (!ids.success) return invalid(ids.error);
  const existing = await db.question.findMany({ where: { eventId: event.id }, select: { id: true } });
  if (existing.length !== ids.data.length || !existing.every((q) => ids.data.includes(q.id))) return fail("notFound");
  await db.$transaction(ids.data.map((qid, sortOrder) => db.question.update({ where: { id: qid }, data: { sortOrder } })));
  refresh();
  return ok();
}

// ─── Reminders ──────────────────────────────────────────────────────

export async function setReminderDays(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "reminders"))) return fail("planFeature");
  const days = reminderDaysSchema.safeParse(input);
  if (!days.success) return invalid(days.error);
  await db.event.update({ where: { id: event.id }, data: { reminderDays: days.data } });
  refresh();
  return ok();
}

/**
 * The host sent a household a WhatsApp reminder themselves (prefilled wa.me chat). Recorded as a Message so the
 * "not replied" list shows when each household was last reminded, whichever way the reminder went out.
 */
export async function logWhatsappReminder(eventId: unknown, householdId: unknown): Promise<Result> {
  const { event } = await access(eventId);
  const hid = id.safeParse(householdId);
  if (!hid.success) return invalid(hid.error);
  const household = await db.household.findFirst({ where: { id: hid.data, eventId: event.id, deletedAt: null, phone: { not: null } }, select: { id: true, phone: true } });
  if (!household) return fail("notFound");
  const now = new Date();
  await db.message.create({
    data: { eventId: event.id, householdId: household.id, channel: "WHATSAPP", kind: WHATSAPP_REMINDER, to: household.phone!, status: "SENT", sentAt: now },
  });
  refresh();
  return ok();
}

/** Queues "remind everyone who hasn't replied" on the job runner; the RSVPs tab shows results as they arrive. */
export async function sendRemindersNow(eventId: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (!(await eventHas(event.plan, "reminders"))) return fail("planFeature");
  if (event.status !== "PUBLISHED") return fail("notPublished");
  if (event.rsvpDeadline && event.rsvpDeadline < new Date()) return fail("closed");
  // Prototype mode has no job runner: send right after responding (emails are logged without Resend).
  if (prototypeMode()) {
    after(() => sendReminders(event.id, "now").then(() => undefined));
    return ok();
  }
  try {
    await inngest.send({ name: REMINDERS_NOW, data: { eventId: event.id } });
  } catch {
    return fail("jobsUnavailable");
  }
  return ok();
}
