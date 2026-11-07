import { beforeEach, describe, expect, it, vi } from "vitest";
import { dueReminder, reminderDaysSchema, summaryKind } from "@/lib/reminders";

vi.mock("server-only", () => ({}));
vi.mock("next-intl/server", () => ({
  getTranslations: async ({ locale }: { locale: string }) => (key: string, v?: Record<string, unknown>) => `${locale}:${key}${v ? JSON.stringify(v) : ""}`,
}));
const sendEmail = vi.fn();
vi.mock("./email", () => ({ sendEmail, simpleHtml: () => "<html>" }));
const loadEventRsvpData = vi.fn();
vi.mock("./rsvp", () => ({ loadEventRsvpData }));

const db = {
  event: { findFirst: vi.fn(), findUnique: vi.fn() },
  message: { findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
  household: { count: vi.fn() },
};
vi.mock("./db", () => ({ db }));

const { sendReminders, sendDailySummary } = await import("./reminders");

describe("reminder schedule", () => {
  const deadline = new Date("2027-01-31T18:29:00Z"); // 23:59 on 31 Jan in Colombo
  it("is due on the listed days before the deadline, in the event's zone", () => {
    expect(dueReminder(deadline, [14, 7, 2], "Asia/Colombo", new Date("2027-01-24T03:00:00Z"))).toBe(7);
    expect(dueReminder(deadline, [14, 7, 2], "Asia/Colombo", new Date("2027-01-23T03:00:00Z"))).toBeNull();
    expect(dueReminder(deadline, [14, 7, 2], "Asia/Colombo", new Date("2027-02-01T03:00:00Z"))).toBeNull(); // closed
    expect(dueReminder(null, [7], "Asia/Colombo")).toBeNull();
  });
  it("accepts up to 5 distinct days and sorts them", () => {
    expect(reminderDaysSchema.parse(["2", "14", "7", "7"])).toEqual([14, 7, 2]);
    expect(reminderDaysSchema.safeParse([0]).success).toBe(false);
    expect(reminderDaysSchema.safeParse([1, 2, 3, 4, 5, 6]).success).toBe(false);
    expect(summaryKind("Asia/Colombo", new Date("2027-01-24T20:00:00Z"))).toBe("summary:2027-01-25");
  });
});

const event = {
  id: "e1",
  slug: "amaya-dinuk",
  title: "Amaya & Dinuk",
  languages: ["en", "si"],
  timezone: "Asia/Colombo",
  rsvpDeadline: new Date("2099-01-31T18:29:00Z"),
  dailySummary: true,
  status: "PUBLISHED",
};
const guest = (status?: string) => ({ name: "x", isChild: false, dietary: null, answers: null, rsvps: status ? [{ functionId: "f1", status, answers: null }] : [] });
const household = (id: string, email: string | null, status?: string, preferredLanguage: string | null = null) => ({
  id, name: `${id} family`, side: null, tags: [], phone: null, email, inviteToken: `tok-${id}`, preferredLanguage, functionIds: ["f1"], guests: [guest(status)],
});

beforeEach(() => {
  vi.clearAllMocks();
  db.event.findFirst.mockResolvedValue(event);
  db.message.create.mockImplementation(async ({ data }: { data: { householdId: string } }) => ({ id: `m-${data.householdId}` }));
  db.message.findMany.mockResolvedValue([]);
  loadEventRsvpData.mockResolvedValue({
    functions: [{ id: "f1", name: "Reception" }],
    questions: [],
    households: [
      household("a", "a@example.com", undefined, "si"),
      household("b", "b@example.com"),
      household("c", null), // pending, no email
      household("d", "d@example.com", "ATTENDING"), // replied
      household("e", "e@example.com"), // already reminded
    ],
  });
});

describe("sendReminders", () => {
  it("emails pending households with an email, in their language, skipping ones already reminded, and records each Message", async () => {
    db.message.findMany.mockResolvedValueOnce([{ householdId: "e" }]);
    sendEmail.mockResolvedValueOnce({ id: "re_1" }).mockRejectedValueOnce(new Error("Resend 422: bad address"));

    await expect(sendReminders("e1", 7)).resolves.toEqual({ sent: 1, failed: 1, skipped: 2 });

    expect(db.message.findMany.mock.calls[0][0].where).toMatchObject({ eventId: "e1", kind: "reminder:7d", householdId: { in: ["a", "b", "e"] } });
    const [first, second] = sendEmail.mock.calls.map((c) => c[0]);
    expect(first.to).toBe("a@example.com");
    expect(first.subject).toMatch(/^si:subject/); // household a prefers Sinhala
    expect(first.text).toContain("/e/amaya-dinuk/si?t=tok-a");
    expect(second.subject).toMatch(/^en:subject/);
    expect(second.text).toContain("/e/amaya-dinuk?t=tok-b");

    expect(db.message.create.mock.calls[0][0].data).toMatchObject({ eventId: "e1", householdId: "a", channel: "EMAIL", kind: "reminder:7d", status: "QUEUED" });
    expect(db.message.update.mock.calls[0][0]).toMatchObject({ where: { id: "m-a" }, data: { status: "SENT", providerMessageId: "re_1" } });
    expect(db.message.update.mock.calls[1][0]).toMatchObject({ where: { id: "m-b" }, data: { status: "FAILED", error: expect.stringContaining("bad address") } });
  });

  it("limits 'send now' to once an hour per household and does nothing after the deadline", async () => {
    await sendReminders("e1", "now", new Date("2098-01-01T00:00:00Z"));
    expect(db.message.findMany.mock.calls[0][0].where.createdAt).toEqual({ gt: new Date("2097-12-31T23:00:00Z") });

    db.event.findFirst.mockResolvedValueOnce({ ...event, rsvpDeadline: new Date("2000-01-01") });
    await expect(sendReminders("e1", 7)).resolves.toEqual({ sent: 0, failed: 0, skipped: 0 });
    const before = sendEmail.mock.calls.length;
    db.event.findFirst.mockResolvedValueOnce({ ...event, status: "DRAFT" });
    await expect(sendReminders("e1", 7)).resolves.toEqual({ sent: 0, failed: 0, skipped: 0 });
    expect(sendEmail).toHaveBeenCalledTimes(before);
  });
});

describe("sendDailySummary", () => {
  it("emails owners and co-hosts once a day, and not when opted out", async () => {
    db.event.findFirst.mockResolvedValueOnce({ ...event, members: [{ user: { email: "owner@example.com" } }, { user: { email: "cohost@example.com" } }] });
    db.message.findMany.mockResolvedValueOnce([{ to: "cohost@example.com" }]); // already got today's
    db.household.count.mockResolvedValue(2);
    sendEmail.mockResolvedValue({ id: "re_2" });
    await expect(sendDailySummary("e1")).resolves.toEqual({ sent: 1 });
    expect(sendEmail.mock.calls[0][0].to).toBe("owner@example.com");
    expect(db.message.create.mock.calls[0][0].data).toMatchObject({ householdId: null, kind: expect.stringMatching(/^summary:\d{4}-\d{2}-\d{2}$/) });

    db.event.findFirst.mockResolvedValueOnce({ ...event, dailySummary: false, members: [] });
    await expect(sendDailySummary("e1")).resolves.toEqual({ sent: 0 });
  });
});
