// Host RSVP dashboard and caterer report numbers, from households with their guests' RSVPs.
import { householdStatus, type HouseholdStatus } from "./guests";
import type { Answer, QuestionDef } from "./rsvp-rules";

type AnswerMap = Record<string, Answer> | null;
export type StatsGuest = {
  name: string;
  isChild: boolean;
  dietary: string | null;
  answers: unknown; // Guest.answers (event-wide questions)
  rsvps: { functionId: string; status: string; answers: unknown }[];
};
export type StatsHousehold = {
  id: string;
  name: string;
  side: string | null;
  tags: string[];
  phone: string | null;
  email: string | null;
  functionIds: string[];
  guests: StatsGuest[];
};

const attends = (g: StatsGuest, fid: string) => g.rsvps.some((r) => r.functionId === fid && r.status === "ATTENDING");
const attendsAny = (g: StatsGuest, fids: string[]) => fids.some((f) => attends(g, f));

/** A person's answer to a question: per-function answers live on that RSVP, event-wide ones on the guest. */
function answerOf(g: StatsGuest, q: Pick<QuestionDef, "id" | "functionId">): Answer | undefined {
  const source = q.functionId ? g.rsvps.find((r) => r.functionId === q.functionId)?.answers : g.answers;
  const a = (source as AnswerMap)?.[q.id];
  return a === "" || (Array.isArray(a) && !a.length) ? undefined : a;
}

/** People answering a question: attending its function, or (event-wide) attending anything they're invited to. */
function respondents(households: StatsHousehold[], q: Pick<QuestionDef, "functionId">, onlyFunction?: string) {
  return households.flatMap((h) =>
    h.guests
      .filter((g) => {
        // A reply stays stored when the host later un-invites the household; only current invitations count.
        if (onlyFunction) return h.functionIds.includes(onlyFunction) && attends(g, onlyFunction);
        return q.functionId ? h.functionIds.includes(q.functionId) && attends(g, q.functionId) : attendsAny(g, h.functionIds);
      })
      .map((g) => ({ household: h.name, guest: g })),
  );
}

export type QuestionSummary =
  | { question: QuestionDef; kind: "counts"; counts: { option: string; count: number }[]; answered: number; total: number }
  | { question: QuestionDef; kind: "text"; answers: { household: string; name: string; text: string }[]; total: number };

/** Counts per option (choice and yes/no) or the list of text answers, from attending people only. */
export function summarizeQuestion(households: StatsHousehold[], q: QuestionDef, onlyFunction?: string, yesNo: [string, string] = ["Yes", "No"]): QuestionSummary {
  const people = respondents(households, q, onlyFunction);
  if (q.type === "TEXT") {
    const answers = people.flatMap(({ household, guest }) => {
      const a = answerOf(guest, q);
      return typeof a === "string" ? [{ household, name: guest.name, text: a }] : [];
    });
    return { question: q, kind: "text", answers, total: people.length };
  }
  const options = q.type === "YES_NO" ? yesNo : q.options;
  const counts = new Map(options.map((o) => [o, 0]));
  let answered = 0;
  for (const { guest } of people) {
    const a = answerOf(guest, q);
    if (a === undefined) continue;
    answered++;
    const picked = typeof a === "boolean" ? [yesNo[a ? 0 : 1]] : Array.isArray(a) ? a : [a];
    for (const o of picked) if (counts.has(o)) counts.set(o, counts.get(o)! + 1);
  }
  return { question: q, kind: "counts", counts: [...counts].map(([option, count]) => ({ option, count })), answered, total: people.length };
}

export type Breakdown = { key: string; households: number; coming: number; declined: number; pending: number };

/** Everything the RSVPs tab shows. People counts per function; households by side and by tag. */
export function rsvpStats(households: StatsHousehold[], functions: { id: string; name: string }[], questions: QuestionDef[], yesNo?: [string, string]) {
  const perFunction = functions.map((f) => {
    const invited = households.filter((h) => h.functionIds.includes(f.id)).flatMap((h) => h.guests);
    const status = (g: StatsGuest) => g.rsvps.find((r) => r.functionId === f.id)?.status;
    const attending = invited.filter((g) => status(g) === "ATTENDING").length;
    const declined = invited.filter((g) => status(g) === "DECLINED").length;
    return { id: f.id, name: f.name, invited: invited.length, attending, declined, pending: invited.length - attending - declined };
  });

  const statuses = new Map(households.map((h) => [h.id, householdStatus(h.guests, h.functionIds)]));
  const breakdown = (keyOf: (h: StatsHousehold) => string[]): Breakdown[] => {
    const rows = new Map<string, Breakdown>();
    for (const h of households) {
      const s = statuses.get(h.id)!;
      for (const key of keyOf(h)) {
        const row = rows.get(key) ?? { key, households: 0, coming: 0, declined: 0, pending: 0 };
        row.households++;
        row.coming += s.attending;
        if (s.status === "declined") row.declined++;
        if (s.status === "pending" || s.status === "maybe") row.pending++;
        rows.set(key, row);
      }
    }
    return [...rows.values()].sort((a, b) => b.households - a.households || a.key.localeCompare(b.key));
  };

  const pending = households.filter((h) => {
    const s = statuses.get(h.id)!.status;
    return s === "pending" || s === "maybe";
  });

  return {
    perFunction,
    bySide: breakdown((h) => [h.side ?? ""]),
    byTag: breakdown((h) => h.tags),
    questions: questions.map((q) => summarizeQuestion(households, q, undefined, yesNo)),
    pending,
    totals: {
      households: households.length,
      responded: households.length - pending.length,
      coming: [...statuses.values()].reduce((n, s) => n + s.attending, 0),
    },
  };
}

/** Caterer report for one function: headcount, meal (choice) counts and dietary notes of the people attending it. */
export function catererReport(households: StatsHousehold[], functionId: string, questions: QuestionDef[], yesNo?: [string, string]) {
  const attending = households
    .filter((h) => h.functionIds.includes(functionId)) // matches the dashboard: un-invited households don't count
    .flatMap((h) => h.guests.filter((g) => attends(g, functionId)).map((guest) => ({ household: h.name, guest })));
  // Questions about this function, or the whole event; for this report only this function's attendees count.
  const relevant = questions.filter((q) => q.functionId === functionId || !q.functionId);
  const summaries = relevant.map((q) => summarizeQuestion(households, q, functionId, yesNo));
  return {
    headcount: {
      total: attending.length,
      adults: attending.filter((a) => !a.guest.isChild).length,
      children: attending.filter((a) => a.guest.isChild).length,
    },
    meals: summaries.filter((s) => s.kind === "counts"),
    notes: [
      ...attending.flatMap(({ household, guest }) => (guest.dietary ? [{ household, name: guest.name, text: guest.dietary }] : [])),
      ...summaries.flatMap((s) => (s.kind === "text" ? s.answers.map((a) => ({ ...a, text: `${s.question.label}: ${a.text}` })) : [])),
    ],
    byHousehold: [...Map.groupBy(attending, (a) => a.household)].map(([household, people]) => ({
      household,
      names: people.map((p) => p.guest.name),
    })),
  };
}

export type { HouseholdStatus };
