import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (k: string) => k }));
vi.mock("./email", () => ({ sendEmail: vi.fn(), simpleHtml: () => "" }));
vi.mock("./rsvp", () => ({ loadEventRsvpData: vi.fn() }));
vi.mock("./messaging", () => ({ recipientsFor: vi.fn() }));
const db = { event: { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn() } };
vi.mock("./db", () => ({ db }));

const { dueMessages, prototypeDailyTick } = await import("./reminders");

beforeEach(() => {
  vi.clearAllMocks();
  process.env.PROTOTYPE_MODE = "true";
  db.event.findMany.mockResolvedValue([{ id: "e1" }]);
  db.event.findUnique.mockResolvedValue(null);
});

it("runs the daily job only from 08:00 Sri Lanka time", async () => {
  await expect(prototypeDailyTick(new Date("2027-01-10T01:00:00Z"))).resolves.toEqual({ skipped: true, events: 0 }); // 06:30 LK
  expect(db.event.findMany).not.toHaveBeenCalled();
  await expect(prototypeDailyTick(new Date("2027-01-10T03:00:00Z"))).resolves.toEqual({ skipped: false, events: 1 }); // 08:30 LK
});

it("never queues WhatsApp/SMS in prototype mode", async () => {
  await expect(dueMessages("e1")).resolves.toEqual([]);
  expect(db.event.findFirst).not.toHaveBeenCalled();
});
