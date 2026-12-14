// Guest list (Household + Guest) rules shared by the host UI, Server Actions, import and export.
import { z } from "zod";
import { whatsappNumber } from "./guest-page";

export const SIDES = ["bride", "groom", "host", "friends"] as const;
export const MAX_IMPORT_ROWS = 2000;

const text = (max: number) => z.string().trim().max(max, "tooLong");
const tag = text(32).min(1, "required");

export const householdSchema = z
  .object({
    name: text(120).min(1, "required"),
    phone: z.union([z.literal(""), z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/, "invalidPhone")]),
    email: z.union([z.literal(""), z.email("invalidEmail").max(191, "tooLong")]),
    members: z
      .array(z.object({ id: z.string().max(40).optional(), name: text(120).min(1, "required") }))
      .max(50, "tooMany"),
    seatCap: z.coerce.number().int("invalid").min(1, "invalid").max(50, "invalid"),
    plusOne: z.boolean(),
    side: z.union([z.literal(""), z.enum(SIDES)]),
    tags: z.array(tag).max(10, "tooMany").transform((t) => [...new Set(t)]),
    functionIds: z.array(z.string().max(40)).max(50),
  })
  // No members typed: a one-person household, named after the household (as import does).
  .transform((h) => (h.members.length ? h : { ...h, members: [{ name: h.name }] }))
  // A plus-one the guest added sits outside the cap, so the host can still edit that household.
  .refine((h) => h.members.length <= h.seatCap + (h.plusOne ? 1 : 0), { path: ["seatCap"], message: "seatCapTooSmall" });

export type HouseholdInput = z.input<typeof householdSchema>;
export type HouseholdData = z.output<typeof householdSchema>;

export const bulkSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("tag"), ids: z.array(z.string().max(40)).min(1).max(2000), tag }),
  z.object({ action: z.literal("invite"), ids: z.array(z.string().max(40)).min(1).max(2000), functionId: z.string().max(40) }),
  z.object({ action: z.literal("delete"), ids: z.array(z.string().max(40)).min(1).max(2000) }),
]);

/** Digits as WhatsApp sees them, so "077 123 4567" and "+94771234567" count as the same phone. */
export const phoneKey = (phone: string) => (phone.trim() ? whatsappNumber(phone) : "");

// ─── RSVP summary ───────────────────────────────────────────────────

export type HouseholdStatus = "pending" | "attending" | "maybe" | "declined";
export const STATUSES: HouseholdStatus[] = ["attending", "maybe", "declined", "pending"];

/** One status per household from its guests' RSVPs to the functions it's invited to; plus how many guests are coming. */
export function householdStatus(
  guests: { rsvps: { functionId: string; status: string }[] }[],
  functionIds: string[],
): { status: HouseholdStatus; attending: number } {
  const invited = new Set(functionIds);
  const answers = guests.map((g) => g.rsvps.filter((r) => invited.has(r.functionId) && r.status !== "PENDING"));
  const all = answers.flat().map((r) => r.status);
  const attending = answers.filter((a) => a.some((r) => r.status === "ATTENDING")).length;
  const status: HouseholdStatus =
    !all.length ? "pending"
    : attending ? "attending"
    : all.includes("MAYBE") ? "maybe"
    : "declined";
  return { status, attending };
}

/**
 * Where a household's invitation stands. One word per household, the furthest step reached:
 * replied (any answer) > opened (personal link opened) > sent (host sent the link) > notSent.
 */
/** Replied = a firm answer (attending or declined), the same rule the RSVPs tab counts by. */
export const hasReplied = (status: HouseholdStatus) => status === "attending" || status === "declined";

export type InviteStage = "notSent" | "sent" | "opened" | "replied";
export const INVITE_STAGES: InviteStage[] = ["notSent", "sent", "opened", "replied"];
export const inviteStage = (h: { sentAt: Date | null; openedAt: Date | null; replied: boolean }): InviteStage =>
  h.replied ? "replied" : h.openedAt ? "opened" : h.sentAt ? "sent" : "notSent";

/**
 * The three numbers the host sees, defined once:
 * households = invitations (one personal link each); guests = named people on the list;
 * seats = places the households may fill (each household's seat cap, plus one where a plus-one is allowed).
 */
export function listTotals(households: { seatCap: number; plusOne: boolean; members: unknown[] }[]) {
  return {
    households: households.length,
    guests: households.reduce((n, h) => n + h.members.length, 0),
    seats: households.reduce((n, h) => n + h.seatCap + (h.plusOne ? 1 : 0), 0),
  };
}

// ─── Import ─────────────────────────────────────────────────────────

/** RFC 4180 CSV: quoted fields, "" escapes, CRLF/LF, leading BOM. Blank lines dropped. */
export function parseCsv(input: string, delimiter = ","): string[][] {
  const text = input.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  row.push(field);
  rows.push(row);
  return rows.filter((r) => r.some((f) => f.trim()));
}

/** Cells pasted from a spreadsheet arrive tab-separated; a pasted CSV keeps its commas. */
export const parsePasted = (text: string) => parseCsv(text, text.includes("\t") ? "\t" : ",");

export const toCsv = (rows: (string | number)[][]) =>
  "﻿" + rows.map((r) => r.map((f) => (/[",\n\r]/.test(String(f)) ? `"${String(f).replace(/"/g, '""')}"` : f)).join(",")).join("\r\n");

export const IMPORT_FIELDS = ["name", "phone", "email", "members", "side", "tags", "seatCap", "plusOne", "functions"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
/** Column index per field; -1 = not imported. */
export type ImportMapping = Record<ImportField, number>;

// Header words we recognise (English plus the sample file's headers).
const HEADER_HINTS: Record<ImportField, string[]> = {
  name: ["household", "name", "family", "guest"],
  phone: ["phone", "mobile", "whatsapp", "tel"],
  email: ["email", "e-mail"],
  members: ["members", "people", "guests"],
  side: ["side"],
  tags: ["tags", "tag", "group"],
  seatCap: ["seats", "seat", "cap", "count"],
  plusOne: ["plus", "+1"],
  functions: ["functions", "function", "events"],
};

export function guessMapping(headers: string[]): ImportMapping {
  const used = new Set<number>();
  const mapping = {} as ImportMapping;
  // Specific fields first so "Household name" isn't taken by members' "guests".
  for (const field of ["phone", "email", "side", "tags", "seatCap", "plusOne", "functions", "members", "name"] as ImportField[]) {
    const i = headers.findIndex((h, i) => !used.has(i) && HEADER_HINTS[field].some((w) => h.toLowerCase().includes(w)));
    mapping[field] = i;
    if (i >= 0) used.add(i);
  }
  return mapping;
}

export type ImportRow = {
  line: number; // 1-based row in the file, header = 1
  status: "ok" | "duplicate" | "error";
  errors: { field: string; code: string }[];
  household?: HouseholdData;
};

const list = (v: string) => v.split(/[;,\n]/).map((s) => s.trim()).filter(Boolean);
const YES = new Set(["yes", "y", "true", "1", "ඔව්", "ஆம்"]);

/**
 * Turns mapped spreadsheet rows into validated households. Empty members → one member named after the household;
 * empty functions → every function; a phone already on the list (or earlier in the file) is a duplicate and skipped.
 */
export function buildImport(
  rows: string[][],
  mapping: ImportMapping,
  ctx: { functions: { id: string; name: string }[]; existingPhones: Iterable<string> },
): ImportRow[] {
  const seen = new Set([...ctx.existingPhones].map(phoneKey).filter(Boolean));
  const fnByName = new Map(ctx.functions.map((f) => [f.name.trim().toLowerCase(), f.id]));

  return rows.map((row, i) => {
    const get = (f: ImportField) => (mapping[f] >= 0 ? (row[mapping[f]] ?? "").trim() : "");
    const errors: ImportRow["errors"] = [];
    const name = get("name");
    const members = list(get("members"));
    const side = get("side").toLowerCase();
    const fnNames = list(get("functions"));
    const functionIds = fnNames.flatMap((n) => {
      const id = fnByName.get(n.toLowerCase());
      if (!id) errors.push({ field: "functions", code: "unknownFunction" });
      return id ? [id] : [];
    });
    const input: HouseholdInput = {
      name,
      phone: get("phone"),
      email: get("email"),
      members: (members.length ? members : [name]).map((m) => ({ name: m })),
      seatCap: get("seatCap") || Math.max(members.length, 1),
      plusOne: YES.has(get("plusOne").toLowerCase()),
      side: (side as HouseholdInput["side"]) ?? "",
      tags: list(get("tags")),
      functionIds: fnNames.length ? functionIds : ctx.functions.map((f) => f.id),
    };
    const parsed = householdSchema.safeParse(input);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) errors.push({ field: issue.path[0] === "functionIds" ? "functions" : String(issue.path[0] ?? ""), code: issue.message });
    }
    if (errors.length || !parsed.success) return { line: i + 2, status: "error", errors };

    const key = phoneKey(parsed.data.phone);
    if (key && seen.has(key)) return { line: i + 2, status: "duplicate", errors: [{ field: "phone", code: "duplicatePhone" }] };
    if (key) seen.add(key);
    return { line: i + 2, status: "ok", errors, household: parsed.data };
  });
}

// ─── Export ─────────────────────────────────────────────────────────

type AnswerMap = Record<string, string | string[] | boolean> | null;

/**
 * One export cell for a question: "Name: answer" per member. Function questions come from that function's
 * RSVP and only count while the person is attending it; event-wide ones from Guest.answers.
 */
export function answerCell(
  guests: { name: string; answers: unknown; rsvps: { functionId: string; status: string; answers: unknown }[] }[],
  q: { id: string; functionId: string | null },
  yesNo: [string, string],
): string {
  return guests
    .flatMap((g) => {
      const source = q.functionId
        ? g.rsvps.find((r) => r.functionId === q.functionId && r.status === "ATTENDING")?.answers
        : g.answers;
      const a = (source as AnswerMap)?.[q.id];
      if (a === undefined || a === "" || (Array.isArray(a) && !a.length)) return [];
      return [`${g.name}: ${typeof a === "boolean" ? yesNo[a ? 0 : 1] : Array.isArray(a) ? a.join(", ") : a}`];
    })
    .join("\n");
}
