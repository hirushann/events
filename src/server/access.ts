import "server-only";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import type { MemberRole } from "@/generated/prisma/client";
import { auth } from "./auth";
import { db } from "./db";

const RANK: Record<MemberRole, number> = { HELPER: 1, COHOST: 2, OWNER: 3 };

/** The signed-in user's id if the session is valid and the account still exists, else null (no redirect). */
export const currentUserId = cache(async (): Promise<string | null> => {
  await connection(); // per request: Auth.js uses crypto randomness, which Next refuses while prerendering
  const session = await auth();
  const userId = session?.user?.id;
  // A session issued before the last password change/reset carries an older version and is rejected.
  const sessionVersion = (session as { sv?: number } | null)?.sv ?? 0;
  const user = userId ? await db.user.findFirst({ where: { id: userId, deletedAt: null, disabledAt: null, sessionVersion }, select: { id: true } }) : null;
  return user?.id ?? null;
});

/**
 * The signed-in user's id; redirects to login without a session. Sessions are JWTs (no server-side revocation),
 * so this also checks the account still exists and isn't deleted or disabled: either signs it out everywhere. Deduped per request.
 */
export const requireUserId = cache(async (): Promise<string> => {
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  return userId;
});

/**
 * The only way host code loads an event. Redirects to login without a session; 404s when the
 * event is missing, soft-deleted, or the user's role is below `minRole` (so we never reveal
 * that an event exists to non-members). Scope every follow-up query by the returned event.id.
 * cache(): the event layout and page both call this in one request.
 */
export const requireEventAccess = cache(async (eventId: string, minRole: MemberRole = "HELPER") => {
  const userId = await requireUserId();

  const member = await db.eventMember.findUnique({
    where: { eventId_userId: { eventId, userId } },
    include: { event: true },
  });
  if (!member || member.event.deletedAt || RANK[member.role] < RANK[minRole]) notFound();

  return { event: member.event, role: member.role, side: member.side, userId };
});
