import "server-only";
import { readOptions, type Answer, type QuestionDef, type Reply, type RsvpPlan } from "@/lib/rsvp";
import { db } from "./db";

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

/** A household's RSVP state for its personal link: members, invited functions, questions and current replies. Never cached. */
export async function loadRsvp(eventId: string, token: unknown) {
  if (typeof token !== "string" || !TOKEN.test(token)) return null;
  const household = await db.household.findFirst({
    where: { eventId, inviteToken: token, deletedAt: null },
    select: {
      id: true,
      name: true,
      seatCap: true,
      plusOne: true,
      invitations: { select: { functionId: true } },
      wishes: { orderBy: { createdAt: "desc" }, take: 1, select: { message: true } },
      guests: {
        where: { deletedAt: null },
        orderBy: [{ addedByGuest: "asc" }, { sortOrder: "asc" }],
        select: { id: true, name: true, addedByGuest: true, answers: true, rsvps: { select: { functionId: true, status: true, answers: true } } },
      },
    },
  });
  if (!household) return null;

  const [functions, questions] = await Promise.all([
    db.function.findMany({
      where: { eventId, id: { in: household.invitations.map((i) => i.functionId) } },
      orderBy: [{ sortOrder: "asc" }, { startsAt: "asc" }],
      select: { id: true },
    }),
    db.question.findMany({ where: { eventId }, orderBy: { sortOrder: "asc" } }),
  ]);
  const functionIds = functions.map((f) => f.id);
  const invited = new Set(functionIds);

  const people = household.guests.map((g) => {
    const responses: Record<string, Reply> = {};
    let answers: Record<string, Answer> = { ...((g.answers as Record<string, Answer> | null) ?? {}) };
    for (const r of g.rsvps) {
      if (!invited.has(r.functionId) || (r.status !== "ATTENDING" && r.status !== "DECLINED")) continue;
      responses[r.functionId] = r.status;
      answers = { ...answers, ...((r.answers as Record<string, Answer> | null) ?? {}) };
    }
    return { id: g.id, name: g.name, addedByGuest: g.addedByGuest, responses, answers };
  });

  return {
    household: { id: household.id, name: household.name, seatCap: household.seatCap, plusOne: household.plusOne },
    functionIds,
    questions: questions
      // Questions for functions this household isn't invited to never show.
      .filter((q) => !q.functionId || invited.has(q.functionId))
      .map((q): QuestionDef => ({ id: q.id, label: q.label, type: q.type, options: readOptions(q.options), required: q.required, functionId: q.functionId })),
    people,
    note: household.wishes[0]?.message ?? "",
    // Replied = everyone has an answer for every invited function.
    replied: people.length > 0 && functionIds.length > 0 && people.every((p) => functionIds.every((f) => p.responses[f])),
  };
}
export type RsvpState = NonNullable<Awaited<ReturnType<typeof loadRsvp>>>;

/**
 * Writes a checked plan (see planRsvp) for one household in one transaction. False when the household's people
 * changed since the plan was made (two submits at once, e.g. a double tap adding a plus-one twice): nothing is
 * written, and a retry plans again from the fresh state.
 */
export async function saveRsvp(householdId: string, plan: RsvpPlan, now = new Date()): Promise<boolean> {
  return db.$transaction(async (tx) => {
    // Serialise submits for this household, then check nobody was added or removed since loadRsvp.
    await tx.$queryRaw`SELECT id FROM Household WHERE id = ${householdId} FOR UPDATE`;
    const active = await tx.guest.count({ where: { householdId, deletedAt: null, id: { notIn: plan.removeIds } } });
    if (active !== plan.people.filter((p) => p.id).length) return false;
    if (plan.removeIds.length) {
      await tx.guest.updateMany({ where: { householdId, id: { in: plan.removeIds } }, data: { deletedAt: now } });
    }
    for (const [i, p] of plan.people.entries()) {
      const guestId = p.id
        ? (await tx.guest.update({ where: { id: p.id, householdId }, data: { answers: p.eventAnswers, ...(p.name && { name: p.name }) } })).id
        : (await tx.guest.create({ data: { householdId, name: p.name!, addedByGuest: true, answers: p.eventAnswers, sortOrder: 100 + i } })).id;
      for (const r of p.replies) {
        const data = { status: r.status, answers: r.answers, respondedAt: now };
        await tx.rSVP.upsert({
          where: { guestId_functionId: { guestId, functionId: r.functionId } },
          create: { guestId, functionId: r.functionId, ...data },
          update: data,
        });
      }
    }
    return true;
  });
}

/** The household's note to the hosts, sent with its reply: one Wish per household, replaced on each reply; empty removes it. */
export async function saveNote(eventId: string, household: { id: string; name: string }, message: string) {
  const existing = await db.wish.findFirst({ where: { eventId, householdId: household.id }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (!message) {
    if (existing) await db.wish.deleteMany({ where: { eventId, householdId: household.id } });
  } else if (existing) {
    await db.wish.update({ where: { id: existing.id }, data: { message, authorName: household.name } });
  } else {
    await db.wish.create({ data: { eventId, householdId: household.id, authorName: household.name, message } });
  }
}

/** Notes guests sent with their replies, newest first, for the host's RSVPs tab. Caller checks access. */
export function loadNotes(eventId: string) {
  return db.wish.findMany({
    where: { eventId, isHidden: false, household: { deletedAt: null } },
    orderBy: { updatedAt: "desc" },
    select: { id: true, authorName: true, message: true, updatedAt: true },
  });
}

/** Everything the host RSVP dashboard, caterer report, reminders and summary emails need for one event. Caller checks access. */
export async function loadEventRsvpData(eventId: string) {
  const [functions, questions, rows] = await Promise.all([
    db.function.findMany({ where: { eventId }, orderBy: [{ sortOrder: "asc" }, { startsAt: "asc" }], select: { id: true, name: true, startsAt: true } }),
    db.question.findMany({ where: { eventId }, orderBy: { sortOrder: "asc" } }),
    db.household.findMany({
      where: { eventId, deletedAt: null },
      orderBy: { name: "asc" },
      include: {
        invitations: { select: { functionId: true } },
        guests: {
          where: { deletedAt: null },
          orderBy: { sortOrder: "asc" },
          select: { name: true, isChild: true, dietary: true, answers: true, rsvps: { select: { functionId: true, status: true, answers: true } } },
        },
      },
    }),
  ]);
  return {
    functions,
    questions: questions.map((q): QuestionDef => ({ id: q.id, label: q.label, type: q.type, options: readOptions(q.options), required: q.required, functionId: q.functionId })),
    households: rows.map((h) => ({
      id: h.id,
      name: h.name,
      side: h.side,
      tags: Array.isArray(h.tags) ? (h.tags as string[]) : [],
      phone: h.phone,
      email: h.email,
      inviteToken: h.inviteToken,
      preferredLanguage: h.preferredLanguage,
      functionIds: h.invitations.map((i) => i.functionId),
      guests: h.guests,
    })),
  };
}
