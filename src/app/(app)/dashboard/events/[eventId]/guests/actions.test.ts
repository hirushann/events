import { beforeEach, describe, expect, it, vi } from "vitest";
import { guessMapping } from "@/lib/guests";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
const requireEventAccess = vi.fn();
vi.mock("@/server/access", () => ({ requireEventAccess }));

const db = {
  function: { findMany: vi.fn() },
  household: { count: vi.fn(), create: vi.fn((a: unknown) => a), findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn((a: unknown) => a), updateMany: vi.fn() },
  guest: { update: vi.fn((a: unknown) => a), updateMany: vi.fn((a: unknown) => a), create: vi.fn((a: unknown) => a) },
  householdFunction: { deleteMany: vi.fn((a: unknown) => a), createMany: vi.fn((a: unknown) => a) },
  $transaction: vi.fn(async (ops: unknown) => ops),
};
vi.mock("@/server/db", () => ({ db }));
const whatsappAccount = vi.fn();
vi.mock("@/server/channels", () => ({ whatsappAccount }));
const smsProvider = vi.fn();
vi.mock("@/server/sms", () => ({ smsProvider }));
const getGuestEvent = vi.fn();
vi.mock("@/server/guest", () => ({ getGuestEvent, newInviteToken: () => "t".repeat(32) }));
const send = vi.fn();
vi.mock("@/server/jobs", () => ({ inngest: { send }, MESSAGES_SEND: "messaging/send" }));

const actions = await import("./actions");

const household = {
  name: "Perera family",
  phone: "077 123 4567",
  email: "",
  members: [{ name: "Sunil" }, { name: "Kamala" }],
  seatCap: 3,
  plusOne: true,
  side: "bride",
  tags: ["office"],
  functionIds: ["f1", "forged"],
};

beforeEach(() => {
  vi.clearAllMocks();
  requireEventAccess.mockResolvedValue({ event: { id: "e1", plan: "FREE" }, role: "COHOST" });
  db.function.findMany.mockResolvedValue([{ id: "f1", name: "Poruwa" }]);
});

describe("saveHousehold", () => {
  it("creates a household as COHOST with a random token, members and only this event's functions", async () => {
    db.household.create.mockResolvedValueOnce({ id: "h1" });
    await expect(actions.saveHousehold("e1", null, household)).resolves.toEqual({ ok: true, data: { id: "h1" } });
    expect(requireEventAccess).toHaveBeenCalledWith("e1", "COHOST");
    expect(db.function.findMany.mock.calls[0][0].where).toEqual({ eventId: "e1", id: { in: ["f1", "forged"] } });
    const { data } = db.household.create.mock.calls[0][0] as { data: Record<string, unknown> };
    expect(data).toMatchObject({
      eventId: "e1",
      plusOne: true,
      side: "bride",
      email: null,
      guests: { create: [{ name: "Sunil", sortOrder: 0 }, { name: "Kamala", sortOrder: 1 }] },
      invitations: { create: [{ functionId: "f1" }] },
    });
    expect(data.inviteToken).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });

  it("rejects invalid input and households from other events", async () => {
    await expect(actions.saveHousehold("e1", null, { ...household, seatCap: 1, plusOne: false })).resolves.toMatchObject({
      ok: false,
      fieldErrors: { seatCap: "seatCapTooSmall" },
    });
    db.household.findFirst.mockResolvedValueOnce(null);
    await expect(actions.saveHousehold("e1", "other", household)).resolves.toMatchObject({ ok: false, error: "notFound" });
    expect(db.household.findFirst.mock.calls[0][0].where).toMatchObject({ id: "other", eventId: "e1" });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("updates members in place, soft-deletes removed ones and never touches another household's guest ids", async () => {
    db.household.findFirst.mockResolvedValueOnce({ id: "h1", guests: [{ id: "g1" }, { id: "g2" }] });
    await actions.saveHousehold("e1", "h1", { ...household, members: [{ id: "g1", name: "Sunil P" }, { id: "x9", name: "New" }] });
    expect(db.guest.updateMany.mock.calls[0][0]).toMatchObject({ where: { householdId: "h1", id: { notIn: ["g1"] } } });
    expect(db.guest.update).toHaveBeenCalledWith({ where: { id: "g1" }, data: { name: "Sunil P", sortOrder: 0 } });
    expect(db.guest.create).toHaveBeenCalledWith({ data: { householdId: "h1", name: "New", sortOrder: 1 } });
  });
});

describe("regenerateToken / bulkUpdate", () => {
  it("rotates the token scoped to the event", async () => {
    db.household.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(actions.regenerateToken("e1", "h1")).resolves.toMatchObject({ ok: true });
    const { where, data } = db.household.updateMany.mock.calls[0][0];
    expect(where).toEqual({ id: "h1", eventId: "e1", deletedAt: null });
    expect(data.inviteToken).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(data.tokenRotatedAt).toBeInstanceOf(Date);
    // A new link starts over: not sent, not opened.
    expect(data).toMatchObject({ sentAt: null, openedAt: null });
  });

  it("marks households as sent (first time only) or not sent, scoped to the event", async () => {
    await expect(actions.markSent("e1", ["h1", "h2"])).resolves.toMatchObject({ ok: true });
    expect(requireEventAccess).toHaveBeenCalledWith("e1", "COHOST");
    let call = db.household.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: { in: ["h1", "h2"] }, eventId: "e1", deletedAt: null, sentAt: null });
    expect(call.data.sentAt).toBeInstanceOf(Date);

    await actions.markSent("e1", ["h1"], false);
    call = db.household.updateMany.mock.calls[1][0];
    expect(call.where).toEqual({ id: { in: ["h1"] }, eventId: "e1", deletedAt: null });
    expect(call.data).toEqual({ sentAt: null });
    await expect(actions.markSent("e1", [])).resolves.toMatchObject({ ok: false });
  });

  it("soft-deletes, tags and invites only within the event", async () => {
    db.household.updateMany.mockResolvedValueOnce({ count: 2 });
    await expect(actions.bulkUpdate("e1", { action: "delete", ids: ["h1", "h2"] })).resolves.toEqual({ ok: true, data: { count: 2 } });
    expect(db.household.updateMany.mock.calls[0][0].where).toEqual({ id: { in: ["h1", "h2"] }, eventId: "e1", deletedAt: null });

    db.household.findMany.mockResolvedValue([{ id: "h1", tags: ["office"] }, { id: "h2", tags: null }]);
    await actions.bulkUpdate("e1", { action: "tag", ids: ["h1", "h2"], tag: "office" });
    expect(db.household.update).toHaveBeenCalledTimes(1);
    expect(db.household.update).toHaveBeenCalledWith({ where: { id: "h2" }, data: { tags: ["office"] } });

    db.function.findMany.mockResolvedValueOnce([]);
    await expect(actions.bulkUpdate("e1", { action: "invite", ids: ["h1"], functionId: "elsewhere" })).resolves.toMatchObject({ ok: false });
    expect(db.householdFunction.createMany).not.toHaveBeenCalled();
  });
});

describe("plan household limits", () => {
  beforeEach(() => requireEventAccess.mockResolvedValue({ event: { id: "e1", plan: "ESSENTIAL" }, role: "COHOST" }));

  it("refuses a new household once the plan is full, and allows the last free place", async () => {
    db.household.count.mockResolvedValueOnce(100);
    await expect(actions.saveHousehold("e1", null, household)).resolves.toMatchObject({ ok: false, error: "planLimit" });
    expect(db.household.create).not.toHaveBeenCalled();

    db.household.count.mockResolvedValueOnce(99);
    db.household.create.mockResolvedValueOnce({ id: "h1" });
    await expect(actions.saveHousehold("e1", null, household)).resolves.toMatchObject({ ok: true });
  });

  it("refuses an import that would pass the limit, but still previews it", async () => {
    db.household.findMany.mockResolvedValue([]);
    db.household.count.mockResolvedValue(100);
    const rows = [["Perera family", "0771234567", "Sunil"]];
    const mapping = guessMapping(["Name", "Phone", "Members"]);
    await expect(actions.importHouseholds("e1", { rows, mapping, commit: false })).resolves.toMatchObject({ ok: true });
    await expect(actions.importHouseholds("e1", { rows, mapping, commit: true })).resolves.toMatchObject({ ok: false, error: "planLimit" });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("importHouseholds", () => {
  const rows = [
    ["Perera family", "0771234567", "Sunil; Kamala"],
    ["Silva family", "+94 77 123 4567", ""],
    ["", "", ""],
  ];
  const mapping = guessMapping(["Name", "Phone", "Members"]);

  it("previews without writing, then creates only valid non-duplicates", async () => {
    db.household.findMany.mockResolvedValue([]);
    const preview = await actions.importHouseholds("e1", { rows, mapping, commit: false });
    expect(preview).toMatchObject({ ok: true, data: { created: 0 } });
    expect(preview.ok && preview.data.rows.map((r) => r.status)).toEqual(["ok", "duplicate", "error"]);
    expect(db.$transaction).not.toHaveBeenCalled();

    await expect(actions.importHouseholds("e1", { rows, mapping, commit: true })).resolves.toMatchObject({ ok: true, data: { created: 1 } });
    const created = db.$transaction.mock.calls[0][0] as { data: { eventId: string; name: string } }[];
    expect(created.map((c) => [c.data.eventId, c.data.name])).toEqual([["e1", "Perera family"]]);
  });

  it("needs a name column", async () => {
    await expect(actions.importHouseholds("e1", { rows, mapping: { ...mapping, name: -1 }, commit: true })).resolves.toMatchObject({
      ok: false,
      error: "mapName",
    });
  });
});

describe("sendInvites", () => {
  const published = { id: "e1", slug: "amaya-dinuk", status: "PUBLISHED", messageCredits: 10 };
  beforeEach(() => {
    requireEventAccess.mockResolvedValue({ event: published, role: "COHOST" });
    whatsappAccount.mockResolvedValue({ phoneNumberId: "1" });
    smsProvider.mockResolvedValue(null);
    getGuestEvent.mockResolvedValue({ card: { hash: "abc" } });
    db.household.findMany.mockResolvedValue([
      { id: "h1", messages: [] },
      { id: "h2", messages: [{ id: "already" }] },
      { id: "h3", messages: [] },
    ]);
  });

  it("queues only households not yet invited, scoped to the event, after checking credits", async () => {
    await expect(actions.sendInvites("e1", ["h1", "h2", "h3", "h9"])).resolves.toEqual({ ok: true, data: { queued: 2, cost: 2 } });
    expect(db.household.findMany.mock.calls[0][0].where).toMatchObject({ id: { in: ["h1", "h2", "h3", "h9"] }, eventId: "e1", optedOutAt: null, phone: { not: null } });
    expect(send).toHaveBeenCalledWith({ name: "messaging/send", data: { eventId: "e1", householdIds: ["h1", "h3"], spec: { type: "invite" } } });
  });

  it("is off in prototype mode", async () => {
    process.env.PROTOTYPE_MODE = "true";
    await expect(actions.sendInvites("e1", ["h1"])).resolves.toMatchObject({ ok: false, error: "featureOff" });
    delete process.env.PROTOTYPE_MODE;
    expect(send).not.toHaveBeenCalled();
  });

  it("blocks without credits, drafts, missing card or channels", async () => {
    requireEventAccess.mockResolvedValueOnce({ event: { ...published, messageCredits: 1 }, role: "COHOST" });
    await expect(actions.sendInvites("e1", ["h1", "h3"])).resolves.toEqual({ ok: false, error: "noCredits", fieldErrors: { credits: "1" } });
    requireEventAccess.mockResolvedValueOnce({ event: { ...published, status: "DRAFT" }, role: "COHOST" });
    await expect(actions.sendInvites("e1", ["h1"])).resolves.toMatchObject({ error: "notPublished" });
    getGuestEvent.mockResolvedValueOnce({ card: null });
    await expect(actions.sendInvites("e1", ["h1"])).resolves.toMatchObject({ error: "needsCard" });
    whatsappAccount.mockResolvedValueOnce(null);
    await expect(actions.sendInvites("e1", ["h1"])).resolves.toMatchObject({ error: "messagingNotConnected" });
    expect(send).not.toHaveBeenCalled();
  });
});
