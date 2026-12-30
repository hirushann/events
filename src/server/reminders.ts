import { eventHas } from "./features";
import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { getTranslations } from "next-intl/server";
import { INTL_LOCALE } from "@/lib/design/data";
import { daysUntil, longDate } from "@/lib/datetime";
import { prototypeMode } from "@/lib/flags";
import { readSchedule } from "@/lib/messaging";
import { dueReminder, readReminderDays, reminderKind, summaryKind } from "@/lib/reminders";
import { rsvpClosed } from "@/lib/rsvp-rules";
import { rsvpStats } from "@/lib/rsvp-stats";
import { db } from "./db";
import { sendEmail, simpleHtml, type Email } from "./email";
import { eventLanguages, guestUrl, householdLocale } from "./guest";
import { recipientsFor, type Spec } from "./messaging";
import { loadEventRsvpData } from "./rsvp";
import { appUrl } from "@/lib/app-url";
import { reportError } from "./error-log";

// The work behind the Inngest jobs (src/server/jobs). Every email is a Message row: QUEUED → SENT or FAILED.

const NOW_COOLDOWN_MS = 60 * 60_000; // "Send now" twice within an hour reaches each household once

async function deliver(eventId: string, householdId: string | null, kind: string, email: Email) {
  const msg = await db.message.create({
    data: { eventId, householdId, channel: "EMAIL", kind, to: email.to, body: email.text, status: "QUEUED" },
    select: { id: true },
  });
  try {
    const { id } = await sendEmail(email);
    await db.message.update({ where: { id: msg.id }, data: { status: "SENT", providerMessageId: id, sentAt: new Date() } });
    return true;
  } catch (e) {
    await db.message.update({ where: { id: msg.id }, data: { status: "FAILED", error: String(e).slice(0, 1000) } });
    return false;
  }
}

/**
 * Emails every household that hasn't replied and has an email address, in its language, with its personal link.
 * Skips households that already got this reminder (or a "now" reminder within the last hour).
 */
export function sendReminders(eventId: string, days: number | "now", now = new Date()) {
  // In-process runs (prototype mode's timer and after()) queue per event, so the "already sent" check below sees
  // the previous run's messages. Across instances, Inngest's per-event concurrency does the same.
  const run = (running.get(eventId) ?? Promise.resolve()).catch(() => {}).then(() => sendRemindersNow(eventId, days, now));
  running.set(eventId, run);
  void run.finally(() => running.get(eventId) === run && running.delete(eventId)).catch(() => {});
  return run;
}
const running = new Map<string, Promise<unknown>>();

async function sendRemindersNow(eventId: string, days: number | "now", now: Date) {
  const event = await db.event.findFirst({ where: { id: eventId, deletedAt: null } });
  if (!event || event.status !== "PUBLISHED" || rsvpClosed(event.rsvpDeadline, now)) return { sent: 0, failed: 0, skipped: 0 };
  const kind = reminderKind(days);
  const { households } = await loadEventRsvpData(event.id);
  const stats = rsvpStats(households, [], []);
  const pending = stats.pending.filter((h) => h.email);

  const already = await db.message.findMany({
    where: {
      eventId: event.id,
      kind,
      householdId: { in: pending.map((h) => h.id) },
      status: { in: ["QUEUED", "SENT", "DELIVERED", "READ"] },
      ...(days === "now" && { createdAt: { gt: new Date(now.getTime() - NOW_COOLDOWN_MS) } }),
    },
    select: { householdId: true },
  });
  const skip = new Set(already.map((m) => m.householdId));
  const languages = eventLanguages(event);
  let sent = 0;
  let failed = 0;

  for (const h of pending) {
    if (skip.has(h.id)) continue;
    const full = households.find((x) => x.id === h.id)!;
    const locale = householdLocale(full.preferredLanguage, languages);
    const t = await getTranslations({ locale, namespace: "email.reminder" });
    const link = guestUrl(event.slug, languages, locale, full.inviteToken);
    const deadline = event.rsvpDeadline
      ? longDate(event.rsvpDeadline, event.timezone, INTL_LOCALE[locale], false)
      : "";
    const lines = [t("greeting", { name: h.name }), t("body", { title: event.title }), deadline ? t("deadline", { date: deadline }) : ""].filter(Boolean);
    const ok = await deliver(event.id, h.id, kind, {
      to: h.email!,
      subject: t("subject", { title: event.title }),
      text: [...lines, `${t("button")}: ${link}`, t("signoff")].join("\n\n"),
      html: simpleHtml(locale, lines, { label: t("button"), href: link }, "guest"),
    });
    if (ok) sent++;
    else failed++;
  }
  return { sent, failed, skipped: skip.size + (stats.pending.length - pending.length) };
}

/** Daily RSVP summary to the event's owners and co-hosts (English: hosts have no stored language yet). Once per day. */
export async function sendDailySummary(eventId: string, now = new Date()) {
  const event = await db.event.findFirst({
    where: { id: eventId, deletedAt: null },
    include: { members: { where: { role: { in: ["OWNER", "COHOST"] } }, select: { user: { select: { email: true } } } } },
  });
  if (!event?.dailySummary || !event.rsvpDeadline || rsvpClosed(event.rsvpDeadline, now)) return { sent: 0 };
  const kind = summaryKind(event.timezone, now);
  const done = new Set(
    (await db.message.findMany({ where: { eventId: event.id, kind, status: { not: "FAILED" } }, select: { to: true } })).map((m) => m.to),
  );
  const recipients = event.members.map((m) => m.user.email).filter((e) => !done.has(e));
  if (!recipients.length) return { sent: 0 };

  const t = await getTranslations({ locale: "en", namespace: "email.summary" });
  const data = await loadEventRsvpData(event.id);
  const s = rsvpStats(data.households, data.functions, []);
  const since = new Date(now.getTime() - 24 * 3_600_000);
  const newReplies = await db.household.count({
    where: { eventId: event.id, deletedAt: null, guests: { some: { rsvps: { some: { respondedAt: { gt: since } } } } } },
  });
  const deadline = new Intl.DateTimeFormat("en-LK", { dateStyle: "long", timeZone: event.timezone }).format(event.rsvpDeadline);
  const link = `${appUrl()}/dashboard/events/${event.id}/rsvps`;
  const lines = [
    t("intro", { title: event.title, deadline }),
    t("totals", { responded: s.totals.responded, households: s.totals.households, coming: s.totals.coming, newReplies }),
    s.perFunction.map((f) => t("function", { name: f.name, attending: f.attending, declined: f.declined, pending: f.pending })).join("\n"),
    t("optOut"),
  ];
  let sent = 0;
  for (const to of recipients) {
    if (await deliver(event.id, null, kind, { to, subject: t("subject", { title: event.title }), text: [...lines, link].join("\n\n"), html: simpleHtml("en", lines, { label: t("button"), href: link }) })) sent++;
  }
  return { sent };
}

/** Events the daily job looks at: published, with a deadline still ahead. */
export async function openEventIds(now = new Date()) {
  const rows = await db.event.findMany({ where: { deletedAt: null, status: "PUBLISHED", rsvpDeadline: { gt: now } }, select: { id: true } });
  return rows.map((r) => r.id);
}

/** One event's daily work: the scheduled reminder if one is due today, then the host summary. */
export async function runDaily(eventId: string, now = new Date()) {
  const event = await db.event.findUnique({ where: { id: eventId }, select: { rsvpDeadline: true, reminderDays: true, timezone: true, plan: true } });
  if (!event) return null;
  const due = dueReminder(event.rsvpDeadline, readReminderDays(event.reminderDays), event.timezone, now);
  // A schedule saved before the plan lost reminders (or on a draft that then bought a smaller plan) sends nothing.
  const reminders = due === null || !(await eventHas(event.plan, "reminders")) ? null : await sendReminders(eventId, due, now);
  const summary = await sendDailySummary(eventId, now);
  return { due, reminders, summary };
}

/**
 * WhatsApp/SMS messages due today for one event (from its messaging schedule): a reminder to non-responders on the
 * scheduled days before the deadline, and a day-before message (with map link) for each function happening tomorrow.
 */
export async function dueMessages(eventId: string, now = new Date()): Promise<{ spec: Spec; householdIds: string[] }[]> {
  if (prototypeMode()) return []; // no WhatsApp/SMS in prototype mode
  const event = await db.event.findFirst({
    where: { id: eventId, deletedAt: null, status: "PUBLISHED" },
    select: { rsvpDeadline: true, timezone: true, messagingSchedule: true, functions: { select: { id: true, startsAt: true } } },
  });
  if (!event) return [];
  const schedule = readSchedule(event.messagingSchedule);
  const specs: Spec[] = [];
  const due = dueReminder(event.rsvpDeadline, schedule.reminderDays, event.timezone, now);
  if (due !== null) specs.push({ type: "reminder", days: due });
  if (schedule.dayBefore) {
    for (const f of event.functions) if (daysUntil(f.startsAt, event.timezone, now) === 1) specs.push({ type: "dayBefore", functionId: f.id });
  }
  const out = [];
  for (const spec of specs) {
    const householdIds = await recipientsFor(eventId, spec);
    if (householdIds.length) out.push({ spec, householdIds });
  }
  return out;
}

/** Events with a messaging schedule: published, and either still taking replies or with a function coming up. */
export async function messagingEventIds(now = new Date()) {
  const rows = await db.event.findMany({
    where: { deletedAt: null, status: "PUBLISHED", NOT: { messagingSchedule: { equals: Prisma.DbNull } }, functions: { some: { startsAt: { gt: now } } } },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

/**
 * Prototype mode's stand-in for the Inngest cron (src/instrumentation.ts runs it hourly): from 08:00 Sri Lanka time,
 * the daily email reminders and host summaries for every open event. Safe to repeat: Message kinds dedupe per day.
 */
export async function prototypeDailyTick(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Colombo" }).format(now));
  if (hour < 8) return { skipped: true, events: 0 };
  const ids = await openEventIds(now);
  for (const id of ids) {
    try {
      await runDaily(id, now);
    } catch (e) {
      await reportError(`[prototype] daily reminders failed for event ${id}`, e);
    }
  }
  return { skipped: false, events: ids.length };
}
