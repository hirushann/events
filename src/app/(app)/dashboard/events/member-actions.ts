"use server";

import { eventHas } from "@/server/features";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { appUrl } from "@/lib/app-url";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { requireEventAccess, requireUserId } from "@/server/access";
import { cohostInviteKey, COHOST_INVITE_DAYS, validCohostInvite } from "@/server/cohost";
import { db } from "@/server/db";

const id = z.string().min(1).max(40);

/** Owner only: a link that lets whoever opens it (signed in) join this event as a co-host. */
export async function createCohostInvite(eventId: unknown): Promise<Result<{ link: string; text: string; days: number }>> {
  const { event } = await requireEventAccess(typeof eventId === "string" ? eventId : "", "OWNER");
  if (!(await eventHas(event.plan, "cohosts"))) return fail("planFeature");
  const link = `${appUrl()}/dashboard/join/${event.id}?k=${cohostInviteKey(event)}`;
  const t = await getTranslations("eventSettings.people");
  return ok({ link, text: t("inviteMessage", { title: event.title, link }), days: COHOST_INVITE_DAYS });
}

/** The signed-in user accepts a co-host link. Someone already on the event keeps their role. */
export async function acceptCohostInvite(eventId: unknown, key: unknown): Promise<Result> {
  const userId = await requireUserId();
  const eid = id.safeParse(eventId);
  if (!eid.success) return fail("inviteInvalid");
  const event = await db.event.findFirst({ where: { id: eid.data, deletedAt: null }, select: { id: true, inviteVersion: true, plan: true } });
  if (!event || !validCohostInvite(event, key)) return fail("inviteInvalid");
  if (!(await eventHas(event.plan, "cohosts"))) return fail("planFeature"); // the plan changed after the link was made
  await db.eventMember.upsert({
    where: { eventId_userId: { eventId: event.id, userId } },
    create: { eventId: event.id, userId, role: "COHOST" },
    update: {},
  });
  redirect(`/dashboard/events/${event.id}`);
}

/** Owner only: take a co-host or helper off the event. The owner can't be removed. */
export async function removeMember(eventId: unknown, memberId: unknown): Promise<Result> {
  const { event } = await requireEventAccess(typeof eventId === "string" ? eventId : "", "OWNER");
  const mid = id.safeParse(memberId);
  if (!mid.success) return invalid(mid.error);
  const { count } = await db.eventMember.deleteMany({ where: { id: mid.data, eventId: event.id, role: { not: "OWNER" } } });
  if (!count) return fail("notFound");
  // Cancel every invite link handed out so far: the removed person may have kept theirs.
  await db.event.update({ where: { id: event.id }, data: { inviteVersion: { increment: 1 } } });
  refresh();
  return ok();
}
