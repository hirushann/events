import { describe, expect, it } from "vitest";
import { googleCalendarUrl, toIcs } from "./calendar";
import { planRsvp, questionSchema, rsvpClosed, rsvpSchema, type QuestionDef, type RsvpContext } from "./rsvp";

const meal: QuestionDef = { id: "q-meal", label: "Meal", type: "SINGLE_CHOICE", options: ["Veg", "Non-veg"], required: true, functionId: "reception" };
const song: QuestionDef = { id: "q-song", label: "Song?", type: "TEXT", options: [], required: false, functionId: null };
const ctx: RsvpContext = {
  members: [
    { id: "g1", addedByGuest: false },
    { id: "g2", addedByGuest: false },
  ],
  seatCap: 2,
  plusOne: true,
  functionIds: ["poruwa", "reception"],
  questions: [meal, song],
};
const all = { poruwa: "ATTENDING", reception: "ATTENDING" } as const;
const plan = (people: unknown[], c = ctx) => planRsvp(rsvpSchema.parse({ people }), c);

describe("planRsvp", () => {
  it("accepts a full reply and splits event answers from per-function answers", () => {
    const res = plan([
      { id: "g1", responses: all, answers: { "q-meal": "Veg", "q-song": " Baila " } },
      { id: "g2", responses: { poruwa: "ATTENDING", reception: "DECLINED" }, answers: { "q-meal": "Veg" } }, // meal not asked: dropped
    ]);
    expect(res.ok && res.plan.people[0]).toEqual({
      id: "g1",
      name: undefined,
      eventAnswers: { "q-song": "Baila" },
      replies: [
        { functionId: "poruwa", status: "ATTENDING", answers: {} },
        { functionId: "reception", status: "ATTENDING", answers: { "q-meal": "Veg" } },
      ],
    });
    expect(res.ok && res.plan.people[1].replies[1]).toEqual({ functionId: "reception", status: "DECLINED", answers: {} });
  });

  it("needs every member and every invited function, and nothing else", () => {
    expect(plan([{ id: "g1", responses: all, answers: { "q-meal": "Veg" } }])).toMatchObject({ ok: false, error: "answerAll" });
    expect(plan([{ id: "g1", responses: { poruwa: "ATTENDING" }, answers: {} }, { id: "g2", responses: all, answers: {} }])).toMatchObject({ error: "answerAll" });
    const extraFn = { ...all, homecoming: "ATTENDING" };
    expect(plan([{ id: "g1", responses: extraFn, answers: {} }, { id: "g2", responses: all, answers: {} }])).toMatchObject({ error: "answerAll" });
  });

  it("rejects other households' guests and duplicates", () => {
    expect(plan([{ id: "g1", responses: all, answers: { "q-meal": "Veg" } }, { id: "intruder", responses: all, answers: {} }])).toMatchObject({ error: "notFound" });
    expect(plan([{ id: "g1", responses: all, answers: { "q-meal": "Veg" } }, { id: "g1", responses: all, answers: { "q-meal": "Veg" } }])).toMatchObject({ error: "notFound" });
  });

  it("enforces required questions and valid choices only for people who attend", () => {
    const g2 = { id: "g2", responses: { poruwa: "DECLINED", reception: "DECLINED" }, answers: {} };
    expect(plan([{ id: "g1", responses: all, answers: {} }, g2])).toMatchObject({ error: "questionRequired", path: "people.0.q-meal" });
    expect(plan([{ id: "g1", responses: all, answers: { "q-meal": "Fish" } }, g2])).toMatchObject({ error: "invalid" });
    expect(plan([{ id: "g1", responses: all, answers: { "q-meal": true } }, g2])).toMatchObject({ error: "invalid" });
    expect(plan([{ id: "g1", responses: { poruwa: "DECLINED", reception: "DECLINED" }, answers: {} }, g2]).ok).toBe(true);
  });

  it("allows guest-added people up to seat cap + plus-one, named, and removes dropped ones", () => {
    const base = [
      { id: "g1", responses: all, answers: { "q-meal": "Veg" } },
      { id: "g2", responses: all, answers: { "q-meal": "Veg" } },
    ];
    const plusOne = { responses: all, answers: { "q-meal": "Non-veg" }, name: "Kamal" };
    expect(plan([...base, plusOne])).toMatchObject({ ok: true });
    expect(plan([...base, { ...plusOne, name: "" }])).toMatchObject({ error: "nameRequired" });
    expect(plan([...base, plusOne, { ...plusOne, name: "Another" }])).toMatchObject({ error: "tooManyGuests" });
    expect(plan([...base, plusOne], { ...ctx, plusOne: false })).toMatchObject({ error: "tooManyGuests" });

    const withAdded = { ...ctx, members: [...ctx.members, { id: "g3", addedByGuest: true }] };
    const res = plan(base, withAdded);
    expect(res.ok && res.plan.removeIds).toEqual(["g3"]);
  });

  it("closes after the deadline", () => {
    expect(rsvpClosed(null)).toBe(false);
    expect(rsvpClosed(new Date("2027-01-01T00:00:00Z"), new Date("2027-01-02T00:00:00Z"))).toBe(true);
    expect(rsvpClosed(new Date("2027-01-03T00:00:00Z"), new Date("2027-01-02T00:00:00Z"))).toBe(false);
  });
});

describe("questionSchema", () => {
  it("needs two options for choice questions and drops options otherwise", () => {
    const q = { label: "Meal", type: "SINGLE_CHOICE", options: ["Veg"], required: true, functionId: "" };
    expect(questionSchema.safeParse(q).error?.issues[0].message).toBe("twoOptions");
    expect(questionSchema.parse({ ...q, options: ["Veg", "Veg", "Fish"] }).options).toEqual(["Veg", "Fish"]);
    expect(questionSchema.parse({ ...q, type: "YES_NO" }).options).toEqual([]);
  });
});

describe("calendar", () => {
  const item = { id: "f1", name: "Poruwa ceremony", startsAt: new Date("2027-02-14T04:30:00Z"), endsAt: null, location: "Cinnamon Grand, Colombo" };
  it("writes a valid ics with escaped text, default end time and folded lines", () => {
    const ics = toIcs("අමායා & Dinuk", [item], "https://x.test/e/a?t=abc", new Date("2027-01-01T00:00:00Z"));
    expect(ics).toContain("DTSTART:20270214T043000Z\r\nDTEND:20270214T073000Z");
    expect(ics).toContain("LOCATION:Cinnamon Grand\\, Colombo");
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("builds a Google Calendar link", () => {
    const url = new URL(googleCalendarUrl("Amaya & Dinuk", item, "https://x.test"));
    expect(url.searchParams.get("dates")).toBe("20270214T043000Z/20270214T073000Z");
    expect(url.searchParams.get("text")).toBe("Amaya & Dinuk – Poruwa ceremony");
  });
});
