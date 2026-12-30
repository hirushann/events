"use server";

import { z } from "zod";
import { phoneKey } from "@/lib/guests";
import { hasRoom } from "@/lib/plans";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { openRsvpSchema, planRsvp, rsvpClosed, rsvpSchema } from "@/lib/rsvp";
import { db } from "@/server/db";
import { getGuestEvent, grantGatePass, hasGatePass, newInviteToken } from "@/server/guest";
import { verifyPassword } from "@/server/password";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { loadRsvp, saveNote, saveRsvp } from "@/server/rsvp";
import { planInfo } from "@/server/settings";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;
const guestEvent = (slug: unknown) => (typeof slug === "string" && slug.length <= 100 ? getGuestEvent(slug) : null);

/** Password gate: on success sets the pass cookie; the page re-renders with the invitation. */
export async function unlockEvent(slug: unknown, _prev: Result | null, formData: FormData): Promise<Result> {
  const password = z.string().min(1).max(100).safeParse(formData.get("password"));
  const event = await guestEvent(slug);
  if (!password.success || !event?.passwordHash) return fail("wrongPassword");
  if (!rateLimit(`unlock:${event.id}:${await clientIp()}`, 10, 10 * MINUTE)) return fail("rateLimited");
  if (!(await verifyPassword(password.data, event.passwordHash))) return fail("wrongPassword");
  await grantGatePass(event.id, event.passwordHash); // setting a cookie re-renders the page
  return ok();
}

/** A household's reply from its personal link. Re-checks the token, deadline, seats and questions on every call. */
export async function submitRsvp(slug: unknown, token: unknown, input: unknown): Promise<Result> {
  const event = await guestEvent(slug);
  if (!event) return fail("notFound");
  if (!event.published) return fail("notPublished");
  // Per invitation, not per address: many phones on one mobile network share an IP, and the evening an invitation
  // goes out a whole family may reply at once. The per-address ceiling only stops a script.
  if (typeof token !== "string" || !TOKEN.test(token)) return fail("notFound");
  if (!rateLimit(`rsvp:${token}`, 20, 10 * MINUTE) || !rateLimit(`rsvp-ip:${await clientIp()}`, 300, 10 * MINUTE)) return fail("rateLimited");
  if (rsvpClosed(event.rsvpDeadline)) return fail("closed");
  const parsed = rsvpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const state = await loadRsvp(event.id, token);
  if (!state) return fail("notFound");

  const result = planRsvp(parsed.data, {
    members: state.people,
    seatCap: state.household.seatCap,
    plusOne: state.household.plusOne,
    functionIds: state.functionIds,
    questions: state.questions,
  });
  if (!result.ok) return fail(result.error, result.path);
  if (!(await saveRsvp(state.household.id, result.plan))) return fail("generic");
  // The note is not sent when the form did not offer it, so an old open tab never wipes one.
  if (parsed.data.note !== undefined) await saveNote(event.id, state.household, parsed.data.note);
  return ok();
}

/** A personal link was opened in a browser: note the first time, for the host's sent / opened / replied view. */
export async function markOpened(slug: unknown, token: unknown): Promise<Result> {
  const event = await guestEvent(slug);
  if (!event?.published || typeof token !== "string" || !TOKEN.test(token)) return fail("notFound");
  if (!rateLimit(`opened:${token}`, 10, 10 * MINUTE) || !rateLimit(`opened-ip:${await clientIp()}`, 600, 10 * MINUTE)) return fail("rateLimited");
  await db.household.updateMany({ where: { eventId: event.id, inviteToken: token, deletedAt: null, openedAt: null }, data: { openedAt: new Date() } });
  return ok();
}

/**
 * Open-link RSVP (host turned it on): add a "self-added" household and hand back its personal-link token so the
 * guest continues on the normal form. A phone number already on the guest list never returns that household's
 * link (anyone could type someone else's number): the guest is asked to use the link the hosts sent.
 * A password-protected event needs the same pass as the page, since the returned token opens the page.
 */
export async function startOpenRsvp(slug: unknown, input: unknown): Promise<Result<{ token: string }>> {
  const event = await guestEvent(slug);
  if (!event?.openRsvp) return fail("notFound");
  if (event.passwordHash && !(await hasGatePass(event.id, event.passwordHash))) return fail("notFound");
  if (!event.published) return fail("notPublished");
  if (rsvpClosed(event.rsvpDeadline)) return fail("closed");
  const parsed = openRsvpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!rateLimit(`open-rsvp:${await clientIp()}`, 20, 10 * MINUTE)) return fail("rateLimited");
  // However many addresses a script uses, one event takes at most 150 self-added households a day.
  if (!rateLimit(`open-rsvp-event:${event.id}`, 150, DAY)) return fail("rateLimited");

  const key = phoneKey(parsed.data.phone);
  const households = await db.household.findMany({
    where: { eventId: event.id, deletedAt: null, phone: { not: null } },
    select: { phone: true },
  });
  if (households.some((h) => phoneKey(h.phone!) === key)) return fail("alreadyInvited");
  // Self-added households count against the plan like any other.
  const [plan, count] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: event.id }, select: { plan: true } }),
    db.household.count({ where: { eventId: event.id, deletedAt: null } }),
  ]);
  if (!hasRoom(plan.plan, count, 1, await planInfo())) return fail("full");

  const token = newInviteToken();
  await db.household.create({
    data: {
      eventId: event.id,
      name: parsed.data.name,
      phone: parsed.data.phone,
      inviteToken: token,
      selfAdded: true,
      seatCap: 1,
      guests: { create: { name: parsed.data.name } },
      invitations: { create: event.functions.map((f) => ({ functionId: f.id })) },
    },
  });
  return ok({ token });
}
