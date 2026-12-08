import { describe, expect, it } from "vitest";
import type { QuestionDef } from "./rsvp-rules";
import { catererReport, rsvpStats, type StatsGuest, type StatsHousehold } from "./rsvp-stats";

const meal: QuestionDef = { id: "meal", label: "Meal", type: "SINGLE_CHOICE", options: ["Veg", "Fish"], required: true, functionId: "rec" };
const allergy: QuestionDef = { id: "allergy", label: "Allergies", type: "TEXT", options: [], required: false, functionId: null };
const kids: QuestionDef = { id: "kids", label: "High chair?", type: "YES_NO", options: [], required: false, functionId: null };

const g = (name: string, rsvps: [string, string, object?][], extra: Partial<StatsGuest> = {}): StatsGuest => ({
  name,
  isChild: false,
  dietary: null,
  answers: null,
  rsvps: rsvps.map(([functionId, status, answers]) => ({ functionId, status, answers: answers ?? null })),
  ...extra,
});
const h = (name: string, side: string | null, tags: string[], functionIds: string[], guests: StatsGuest[]): StatsHousehold => ({
  id: name, name, side, tags, phone: null, email: null, functionIds, guests,
});

const households = [
  h("Perera", "bride", ["office"], ["poruwa", "rec"], [
    g("Sunil", [["poruwa", "ATTENDING"], ["rec", "ATTENDING", { meal: "Fish" }]], { answers: { allergy: "Nuts", kids: true } }),
    g("Kamala", [["poruwa", "ATTENDING"], ["rec", "DECLINED", { meal: "Veg" }]], { dietary: "No pork" }),
    g("Nimal", [["poruwa", "ATTENDING"], ["rec", "ATTENDING", { meal: "Veg" }]], { isChild: true }),
  ]),
  h("Silva", "groom", ["office", "school"], ["rec"], [g("Ruwan", [["rec", "DECLINED"]])]),
  h("Dias", "groom", [], ["poruwa", "rec"], [g("Asela", []), g("Dilini", [])]),
];
const functions = [{ id: "poruwa", name: "Poruwa" }, { id: "rec", name: "Reception" }];

describe("rsvpStats", () => {
  const s = rsvpStats(households, functions, [meal, allergy, kids]);

  it("counts people per function, only for households invited to it", () => {
    expect(s.perFunction).toEqual([
      { id: "poruwa", name: "Poruwa", invited: 5, attending: 3, declined: 0, pending: 2 },
      { id: "rec", name: "Reception", invited: 6, attending: 2, declined: 2, pending: 2 },
    ]);
    expect(s.totals).toEqual({ households: 3, responded: 2, coming: 3 });
  });

  it("breaks households down by side and tag", () => {
    expect(s.bySide).toEqual([
      { key: "groom", households: 2, coming: 0, declined: 1, pending: 1 },
      { key: "bride", households: 1, coming: 3, declined: 0, pending: 0 },
    ]);
    expect(s.byTag.find((r) => r.key === "office")).toEqual({ key: "office", households: 2, coming: 3, declined: 1, pending: 0 });
  });

  it("summarises answers from attending people only and lists who hasn't replied", () => {
    const [mealS, allergyS, kidsS] = s.questions;
    // Kamala declined the reception, so her "Veg" doesn't count.
    expect(mealS).toMatchObject({ kind: "counts", counts: [{ option: "Veg", count: 1 }, { option: "Fish", count: 1 }], answered: 2, total: 2 });
    expect(allergyS).toMatchObject({ kind: "text", answers: [{ household: "Perera", name: "Sunil", text: "Nuts" }] });
    expect(kidsS).toMatchObject({ counts: [{ option: "Yes", count: 1 }, { option: "No", count: 0 }] });
    expect(s.pending.map((p) => p.name)).toEqual(["Dias"]);
  });
});

describe("catererReport", () => {
  it("gives headcount, meals and dietary notes for one function", () => {
    const r = catererReport(households, "rec", [meal, allergy]);
    expect(r.headcount).toEqual({ total: 2, adults: 1, children: 1 });
    expect(r.meals[0].counts).toEqual([{ option: "Veg", count: 1 }, { option: "Fish", count: 1 }]);
    // Kamala's "No pork" isn't listed: she isn't attending the reception.
    expect(r.notes).toEqual([{ household: "Perera", name: "Sunil", text: "Allergies: Nuts" }]);
    expect(r.byHousehold).toEqual([{ household: "Perera", names: ["Sunil", "Nimal"] }]);
  });

  it("leaves out a household that replied but was later un-invited from the function", () => {
    const uninvited = h("Fernando", null, [], ["poruwa"], [g("Mahesh", [["rec", "ATTENDING", { meal: "Fish" }]], { dietary: "Halal" })]);
    const r = catererReport([...households, uninvited], "rec", [meal, allergy]);
    expect(r.headcount.total).toBe(2);
    expect(r.meals[0].counts).toEqual([{ option: "Veg", count: 1 }, { option: "Fish", count: 1 }]);
    expect(r.notes.map((n) => n.name)).not.toContain("Mahesh");
  });
});
