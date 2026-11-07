"use server";

import { updateTag } from "next/cache";
import { guestPageSchema } from "@/lib/guest-page";
import { invalid, ok, type Result } from "@/lib/result";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { eventTag } from "@/server/guest";

export async function saveGuestPage(eventId: unknown, input: unknown): Promise<Result> {
  const { event } = await requireEventAccess(typeof eventId === "string" ? eventId : "", "COHOST");
  const parsed = guestPageSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  await db.event.update({ where: { id: event.id }, data: { page: parsed.data } });
  updateTag(eventTag(event.id));
  return ok();
}
