// RSVP rules without Zod, so the guest page's form can run them in the browser (src/lib/rsvp.ts has the schemas).

export const QUESTION_TYPES = ["TEXT", "SINGLE_CHOICE", "MULTI_CHOICE", "YES_NO"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export type QuestionDef = { id: string; label: string; type: QuestionType; options: string[]; required: boolean; functionId: string | null };
export type Answer = string | string[] | boolean;
export type Reply = "ATTENDING" | "DECLINED";
/** A reply as the form sends it (rsvpSchema's output). */
export type RsvpPeople = { people: { id?: string; name?: string; responses: Record<string, Reply>; answers: Record<string, Answer> }[] };

export type RsvpContext = {
  members: { id: string; addedByGuest: boolean }[]; // the household's current (non-deleted) guests
  seatCap: number;
  plusOne: boolean;
  functionIds: string[]; // functions the household is invited to
  questions: QuestionDef[];
};

export type RsvpPlan = {
  people: {
    id?: string;
    name?: string; // set for guest-added people (created or renamed)
    eventAnswers: Record<string, Answer>;
    replies: { functionId: string; status: Reply; answers: Record<string, Answer> }[];
  }[];
  removeIds: string[]; // guest-added people the household took off
};

type Fail = { ok: false; error: string; path?: string };

/** Seats a household may fill: its seat cap, plus one if a plus-one is allowed. */
export const maxPeople = (ctx: Pick<RsvpContext, "seatCap" | "plusOne">) => ctx.seatCap + (ctx.plusOne ? 1 : 0);

/** Questions this person must see: event-wide ones if they attend anything, function ones for functions they attend. */
export function questionsFor(questions: QuestionDef[], responses: Record<string, Reply>) {
  const attends = (fid: string) => responses[fid] === "ATTENDING";
  return questions.filter((q) => (q.functionId ? attends(q.functionId) : Object.values(responses).includes("ATTENDING")));
}

/** Cleaned answer, or undefined when unanswered; null when it doesn't fit the question. */
function cleanAnswer(q: QuestionDef, a: Answer | undefined): Answer | undefined | null {
  if (a === undefined || a === "" || (Array.isArray(a) && a.length === 0)) return undefined;
  switch (q.type) {
    case "TEXT":
      return typeof a === "string" ? a.trim() || undefined : null;
    case "YES_NO":
      return typeof a === "boolean" ? a : null;
    case "SINGLE_CHOICE":
      return typeof a === "string" && q.options.includes(a) ? a : null;
    case "MULTI_CHOICE":
      return Array.isArray(a) && a.every((o) => q.options.includes(o)) ? [...new Set(a)] : null;
  }
}

/** Checks a household's reply against its invitation and turns it into writes. Everything the client sent is re-checked here. */
export function planRsvp(input: RsvpPeople, ctx: RsvpContext): { ok: true; plan: RsvpPlan } | Fail {
  const byId = new Map(ctx.members.map((m) => [m.id, m]));
  const hostIds = ctx.members.filter((m) => !m.addedByGuest).map((m) => m.id);
  const seen = new Set<string>();
  const invited = new Set(ctx.functionIds);
  const plan: RsvpPlan = { people: [], removeIds: [] };

  for (const [i, p] of input.people.entries()) {
    const member = p.id ? byId.get(p.id) : undefined;
    if (p.id && (!member || seen.has(p.id))) return { ok: false, error: "notFound" };
    if (p.id) seen.add(p.id);
    const extra = !member || member.addedByGuest;
    if (extra && !p.name) return { ok: false, error: "nameRequired", path: `people.${i}.name` };

    const keys = Object.keys(p.responses);
    if (keys.length !== invited.size || !keys.every((k) => invited.has(k))) return { ok: false, error: "answerAll", path: `people.${i}` };

    const answers: Record<string, Answer> = {};
    for (const q of questionsFor(ctx.questions, p.responses)) {
      const a = cleanAnswer(q, p.answers[q.id]);
      if (a === null) return { ok: false, error: "invalid", path: `people.${i}.${q.id}` };
      if (a === undefined && q.required) return { ok: false, error: "questionRequired", path: `people.${i}.${q.id}` };
      if (a !== undefined) answers[q.id] = a;
    }
    const pick = (fid: string | null) => Object.fromEntries(ctx.questions.filter((q) => q.functionId === fid && q.id in answers).map((q) => [q.id, answers[q.id]]));

    plan.people.push({
      id: member?.id,
      name: extra ? p.name : undefined,
      eventAnswers: pick(null),
      replies: ctx.functionIds.map((functionId) => ({ functionId, status: p.responses[functionId], answers: pick(functionId) })),
    });
  }

  if (!hostIds.every((id) => seen.has(id))) return { ok: false, error: "answerAll" };
  if (plan.people.length > Math.max(maxPeople(ctx), hostIds.length)) return { ok: false, error: "tooManyGuests" };
  plan.removeIds = ctx.members.filter((m) => m.addedByGuest && !seen.has(m.id)).map((m) => m.id);
  return { ok: true, plan };
}

/** Replies close at the deadline (stored as the end of that day in the event's zone). */
export const rsvpClosed = (deadline: Date | null, now = new Date()) => !!deadline && now > deadline;
