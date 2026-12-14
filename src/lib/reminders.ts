// RSVP reminder schedule: which reminders are due, and the Message.kind keys that stop double sends.
import { z } from "zod";
import { daysUntil, utcToZoned } from "./datetime";

export const DEFAULT_REMINDER_DAYS = [14, 7, 2];

/** Days before the deadline, e.g. [14, 7, 2]: up to 5 distinct whole days between 1 and 90, largest first. */
export const reminderDaysSchema = z
  .array(z.coerce.number().int("invalid").min(1, "invalid").max(90, "invalid"))
  .max(5, "tooMany")
  .transform((d) => [...new Set(d)].sort((a, b) => b - a));

export const readReminderDays = (json: unknown): number[] => {
  const parsed = reminderDaysSchema.safeParse(json);
  return parsed.success ? parsed.data : [];
};

/** The scheduled reminder due today in the event's zone (e.g. 7 when the deadline is 7 days away), else null. */
export function dueReminder(deadline: Date | null, days: number[], timeZone: string, now = new Date()): number | null {
  if (!deadline || now > deadline) return null;
  const left = daysUntil(deadline, timeZone, now);
  return days.includes(left) ? left : null;
}

/** Message.kind values; one scheduled reminder per offset per household, one summary per host per day. */
export const reminderKind = (days: number | "now") => (days === "now" ? "reminder:now" : `reminder:${days}d`);
export const summaryKind = (timeZone: string, now = new Date()) => `summary:${utcToZoned(now, timeZone).slice(0, 10)}`;

const DAY = 24 * 60 * 60 * 1000;
/**
 * Households the host already reminded on WhatsApp in the last day: left out of the "send next" queue so nobody
 * is nudged twice in a row.
 */
export function remindedRecently(messages: { householdId: string | null; channel: string; createdAt: Date }[], now = Date.now()): Set<string> {
  return new Set(messages.filter((m) => m.channel === "WHATSAPP" && m.householdId && m.createdAt.getTime() > now - DAY).map((m) => m.householdId!));
}
