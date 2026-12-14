import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ refresh: vi.fn(), updateTag }));
const after = vi.fn();
vi.mock("next/server", () => ({ after }));
const sendReminders = vi.fn(async () => ({ sent: 0, failed: 0, skipped: 0 }));
vi.mock("@/server/reminders", () => ({ sendReminders }));
vi.mock("@/server/guest", () => ({ eventTag: (id: string) => `event:${id}` }));
const requireEventAccess = vi.fn();
vi.mock("@/server/access", () => ({ requireEventAccess }));
const send = vi.fn();
vi.mock("@/server/jobs", () => ({ inngest: { send }, REMINDERS_NOW: "rsvp/reminders.send-now" }));
const db = {
  event: { update: vi.fn() },
  function: { findFirst: vi.fn() },
  household: { findFirst: vi.fn() },
  message: { create: vi.fn() },
  question: { aggregate: vi.fn(), create: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
};
vi.mock("@/server/db", () => ({ db }));

const actions = await import("./actions");

beforeEach(() => {
  vi.clearAllMocks();
  requireEventAccess.mockResolvedValue({ event: { id: "e1", status: "PUBLISHED", rsvpDeadline: new Date("2099-01-01") }, role: "COHOST" });
});

describe("reminders", () => {
  it("saves a cleaned schedule as COHOST", async () => {
    await expect(actions.setReminderDays("e1", ["7", "14", "2"])).resolves.toMatchObject({ ok: true });
    expect(requireEventAccess).toHaveBeenCalledWith("e1", "COHOST");
    expect(db.event.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { reminderDays: [14, 7, 2] } });
    await expect(actions.setReminderDays("e1", ["-1"])).resolves.toMatchObject({ ok: false });
  });

  it("sends right away without the job runner in prototype mode", async () => {
    process.env.PROTOTYPE_MODE = "true";
    await expect(actions.sendRemindersNow("e1")).resolves.toMatchObject({ ok: true });
    delete process.env.PROTOTYPE_MODE;
    expect(send).not.toHaveBeenCalled();
    await after.mock.calls[0][0]();
    expect(sendReminders).toHaveBeenCalledWith("e1", "now");
  });

  it("queues 'send now' on the job runner, and reports when it can't", async () => {
    await expect(actions.sendRemindersNow("e1")).resolves.toMatchObject({ ok: true });
    expect(send).toHaveBeenCalledWith({ name: "rsvp/reminders.send-now", data: { eventId: "e1" } });

    send.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    await expect(actions.sendRemindersNow("e1")).resolves.toMatchObject({ ok: false, error: "jobsUnavailable" });

    requireEventAccess.mockResolvedValueOnce({ event: { id: "e1", status: "DRAFT", rsvpDeadline: null }, role: "OWNER" });
    await expect(actions.sendRemindersNow("e1")).resolves.toMatchObject({ ok: false, error: "notPublished" });
    requireEventAccess.mockResolvedValueOnce({ event: { id: "e1", status: "PUBLISHED", rsvpDeadline: new Date("2000-01-01") }, role: "OWNER" });
    await expect(actions.sendRemindersNow("e1")).resolves.toMatchObject({ ok: false, error: "closed" });
  });
});

describe("WhatsApp reminders sent by hand", () => {
  it("records a reminder for a household of this event that has a phone", async () => {
    db.household.findFirst.mockResolvedValueOnce({ id: "h1", phone: "0771234567" });
    await expect(actions.logWhatsappReminder("e1", "h1")).resolves.toMatchObject({ ok: true });
    expect(db.household.findFirst.mock.calls[0][0].where).toEqual({ id: "h1", eventId: "e1", deletedAt: null, phone: { not: null } });
    expect(db.message.create.mock.calls[0][0].data).toMatchObject({ eventId: "e1", householdId: "h1", channel: "WHATSAPP", kind: "reminder:whatsapp", to: "0771234567", status: "SENT" });

    db.household.findFirst.mockResolvedValueOnce(null);
    await expect(actions.logWhatsappReminder("e1", "other-events-household")).resolves.toMatchObject({ ok: false, error: "notFound" });
    expect(db.message.create).toHaveBeenCalledTimes(1);
  });
});

describe("questions and open link", () => {
  it("creates a question only for this event's functions", async () => {
    db.function.findFirst.mockResolvedValueOnce(null);
    const q = { label: "Meal", type: "SINGLE_CHOICE", options: ["Veg", "Fish"], required: true, functionId: "other-event-fn" };
    await expect(actions.saveQuestion("e1", null, q)).resolves.toMatchObject({ ok: false, error: "notFound" });

    db.function.findFirst.mockResolvedValueOnce({ id: "f1" });
    db.question.aggregate.mockResolvedValueOnce({ _max: { sortOrder: 2 } });
    await expect(actions.saveQuestion("e1", null, { ...q, functionId: "f1" })).resolves.toMatchObject({ ok: true });
    expect(db.question.create.mock.calls[0][0].data).toMatchObject({ eventId: "e1", functionId: "f1", sortOrder: 3, options: ["Veg", "Fish"] });
  });

  it("scopes edits and deletes to the event", async () => {
    db.question.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(actions.saveQuestion("e1", "q9", { label: "Song", type: "TEXT", options: [], required: false, functionId: "" })).resolves.toMatchObject({ error: "notFound" });
    expect(db.question.updateMany.mock.calls[0][0].where).toEqual({ id: "q9", eventId: "e1" });
    await actions.deleteQuestion("e1", "q9");
    expect(db.question.deleteMany).toHaveBeenCalledWith({ where: { id: "q9", eventId: "e1" } });
  });

  it("expires the cached guest page when the open link changes", async () => {
    await actions.setOpenRsvp("e1", true);
    expect(updateTag).toHaveBeenCalledWith("event:e1");
  });
});
