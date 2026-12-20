"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { prototypeMode } from "@/lib/flags";
import { CREDIT_PACKS, messagingScheduleSchema } from "@/lib/messaging";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";

const access = (eventId: unknown) => requireEventAccess(typeof eventId === "string" ? eventId : "", "COHOST");

export async function setMessagingSchedule(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await access(eventId);
  if (prototypeMode()) return fail("featureOff");
  const parsed = messagingScheduleSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  await db.event.update({ where: { id: event.id }, data: { messagingSchedule: parsed.data } });
  refresh();
  return ok();
}

/**
 * Asks for a credit pack. Recorded as a pending manual Payment; a platform admin approves it after payment
 * (bank transfer etc.) and the credits are added. Card payments (payments.lk) will complete the same Payment.
 */
export async function requestCredits(eventId: unknown, packId: unknown): Promise<Result> {
  const { event, userId } = await access(eventId);
  if (prototypeMode()) return fail("featureOff");
  const pack = CREDIT_PACKS.find((p) => p.id === packId);
  if (!pack) return invalid(new z.ZodError([{ code: "custom", path: ["pack"], message: "invalid", input: packId }]));
  const pending = await db.payment.count({ where: { eventId: event.id, status: "PENDING", credits: { not: null } } });
  if (pending >= 3) return fail("tooManyRequests");
  await db.payment.create({ data: { userId, eventId: event.id, credits: pack.credits, amount: pack.priceLkr, currency: "LKR", provider: "manual" } });
  refresh();
  return ok();
}
