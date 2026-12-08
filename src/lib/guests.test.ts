import { describe, expect, it } from "vitest";
import { answerCell, buildImport, guessMapping, householdSchema, householdStatus, parseCsv, toCsv } from "./guests";

describe("parseCsv / toCsv", () => {
  it("handles BOM, quotes, escaped quotes, commas, CRLF and blank lines", () => {
    const csv = '﻿Name,Members\r\n"Perera, family","Sunil; ""Kamala"""\r\n\r\nSilva family,Nimal\n';
    expect(parseCsv(csv)).toEqual([
      ["Name", "Members"],
      ["Perera, family", 'Sunil; "Kamala"'],
      ["Silva family", "Nimal"],
    ]);
  });
  it("round-trips", () => {
    const rows = [["a,b", 'say "hi"', "line\nbreak"], ["සුනිල්", "x", "1"]];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

describe("householdSchema", () => {
  const base = { name: "Perera family", phone: "", email: "", members: [{ name: "Sunil" }], seatCap: 2, plusOne: false, side: "", tags: [], functionIds: [] };
  it("uses the household name when no members are given, and needs enough seats for every member", () => {
    expect(householdSchema.safeParse(base).success).toBe(true);
    expect(householdSchema.parse({ ...base, members: [] }).members).toEqual([{ name: "Perera family" }]);
    // The guest's own plus-one doesn't block the host from editing the household.
    expect(householdSchema.safeParse({ ...base, seatCap: 1, plusOne: true, members: [{ name: "A" }, { name: "A's guest" }] }).success).toBe(true);
    const tooSmall = householdSchema.safeParse({ ...base, seatCap: 1, members: [{ name: "A" }, { name: "B" }] });
    expect(tooSmall.error?.issues[0]).toMatchObject({ path: ["seatCap"], message: "seatCapTooSmall" });
  });
  it("only accepts known sides and dedupes tags", () => {
    expect(householdSchema.safeParse({ ...base, side: "aunty" }).success).toBe(false);
    expect(householdSchema.parse({ ...base, tags: ["office", "office"] }).tags).toEqual(["office"]);
  });
});

describe("householdStatus", () => {
  const fns = ["poruwa", "reception"];
  const g = (...rsvps: [string, string][]) => ({ rsvps: rsvps.map(([functionId, status]) => ({ functionId, status })) });
  it("summarises only invited functions", () => {
    expect(householdStatus([g(), g()], fns)).toEqual({ status: "pending", attending: 0 });
    expect(householdStatus([g(["poruwa", "ATTENDING"]), g(["poruwa", "DECLINED"])], fns)).toEqual({ status: "attending", attending: 1 });
    expect(householdStatus([g(["poruwa", "MAYBE"])], fns).status).toBe("maybe");
    expect(householdStatus([g(["poruwa", "DECLINED"])], fns).status).toBe("declined");
    expect(householdStatus([g(["homecoming", "ATTENDING"])], fns).status).toBe("pending");
  });
});

describe("import", () => {
  const functions = [
    { id: "f1", name: "Poruwa" },
    { id: "f2", name: "Reception" },
  ];
  const headers = ["Household name", "Phone", "Members", "Side", "Seats", "Plus one", "Functions", "Tags"];

  it("guesses columns from headers", () => {
    expect(guessMapping(headers)).toMatchObject({ name: 0, phone: 1, members: 2, side: 3, seatCap: 4, plusOne: 5, functions: 6, tags: 7, email: -1 });
  });

  it("validates rows, defaults members and functions, and flags duplicate phones", () => {
    const mapping = guessMapping(headers);
    const rows = [
      ["Perera family", "077 123 4567", "Sunil; Kamala", "Bride", "", "yes", "", "office"],
      ["Silva family", "+94771234567", "", "groom", "1", "", "reception", ""], // same phone as row 1
      ["Fernando family", "0719998888", "", "", "", "", "Homecoming", ""], // unknown function
      ["", "0711112222", "A", "", "", "", "", ""], // no name
      ["Dias family", "0700000000", "", "", "", "", "", ""], // phone already on the list
      ["Jayasinghe family", "", "Ruwan", "aunty", "", "", "", ""], // unknown side
    ];
    const report = buildImport(rows, mapping, { functions, existingPhones: ["+94 70 000 0000"] });

    expect(report[0]).toMatchObject({ line: 2, status: "ok" });
    expect(report[0].household).toMatchObject({
      members: [{ name: "Sunil" }, { name: "Kamala" }],
      seatCap: 2,
      plusOne: true,
      side: "bride",
      tags: ["office"],
      functionIds: ["f1", "f2"],
    });
    expect(report[1]).toMatchObject({ line: 3, status: "duplicate" });
    expect(report[2]).toMatchObject({ status: "error", errors: [{ field: "functions", code: "unknownFunction" }] });
    expect(report[3]).toMatchObject({ status: "error", errors: [{ field: "name", code: "required" }] });
    expect(report[4].status).toBe("duplicate");
    expect(report[5]).toMatchObject({ status: "error", errors: [{ field: "side" }] });
  });
});

describe("answerCell", () => {
  const guests = [
    { name: "Sunil", answers: { song: "Baila", kids: true }, rsvps: [{ functionId: "rec", status: "ATTENDING", answers: { meal: "Fish", extras: ["Cake", "Tea"] } }] },
    { name: "Kamala", answers: { kids: false }, rsvps: [{ functionId: "rec", status: "DECLINED", answers: { meal: "Veg" } }] },
    { name: "Nimal", answers: null, rsvps: [] },
  ];
  const yesNo: [string, string] = ["Yes", "No"];
  it("lists each member's answer, only for functions they attend", () => {
    expect(answerCell(guests, { id: "meal", functionId: "rec" }, yesNo)).toBe("Sunil: Fish"); // Kamala declined
    expect(answerCell(guests, { id: "extras", functionId: "rec" }, yesNo)).toBe("Sunil: Cake, Tea");
    expect(answerCell(guests, { id: "song", functionId: null }, yesNo)).toBe("Sunil: Baila");
    expect(answerCell(guests, { id: "kids", functionId: null }, yesNo)).toBe("Sunil: Yes\nKamala: No");
    expect(answerCell(guests, { id: "missing", functionId: null }, yesNo)).toBe("");
  });
});
