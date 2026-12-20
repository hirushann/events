import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT ${url}`);
});
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string, v: Record<string, string>) => `${key} ${v.link}` }));
const requireEventAccess = vi.fn();
const requireUserId = vi.fn(async () => "u2");
vi.mock("@/server/access", () => ({ requireEventAccess, requireUserId }));
const db = { event: { findFirst: vi.fn(), update: vi.fn() }, eventMember: { upsert: vi.fn(), deleteMany: vi.fn() } };
vi.mock("@/server/db", () => ({ db }));

process.env.AUTH_SECRET = "test-secret";
process.env.APP_URL = "https://example.test";
const { cohostInviteKey } = await import("@/server/cohost");
const actions = await import("./member-actions");

beforeEach(() => {
  vi.clearAllMocks();
  requireEventAccess.mockResolvedValue({ event: { id: "e1", title: "Amaya & Dinuk", inviteVersion: 0 }, role: "OWNER" });
});

describe("co-host invites", () => {
  it("only the owner can make a link, and the link opens the join page for that event", async () => {
    const res = await actions.createCohostInvite("e1");
    expect(requireEventAccess).toHaveBeenCalledWith("e1", "OWNER");
    expect(res.ok && res.data.link).toMatch(/^https:\/\/example\.test\/dashboard\/join\/e1\?k=/);
  });

  it("adds the signed-in user as COHOST with a valid link, keeping an existing role", async () => {
    db.event.findFirst.mockResolvedValue({ id: "e1", inviteVersion: 0 });
    await expect(actions.acceptCohostInvite("e1", cohostInviteKey({ id: "e1", inviteVersion: 0 }))).rejects.toThrow("REDIRECT /dashboard/events/e1");
    expect(db.eventMember.upsert).toHaveBeenCalledWith({
      where: { eventId_userId: { eventId: "e1", userId: "u2" } },
      create: { eventId: "e1", userId: "u2", role: "COHOST" },
      update: {},
    });
  });

  it("refuses a link for another event, a made-up key, a cancelled link, or a deleted event", async () => {
    db.event.findFirst.mockResolvedValue({ id: "e1", inviteVersion: 0 });
    await expect(actions.acceptCohostInvite("e1", cohostInviteKey({ id: "e2", inviteVersion: 0 }))).resolves.toMatchObject({ ok: false, error: "inviteInvalid" });
    await expect(actions.acceptCohostInvite("e1", "zzz.zzz")).resolves.toMatchObject({ ok: false, error: "inviteInvalid" });
    db.event.findFirst.mockResolvedValueOnce({ id: "e1", inviteVersion: 1 });
    await expect(actions.acceptCohostInvite("e1", cohostInviteKey({ id: "e1", inviteVersion: 0 }))).resolves.toMatchObject({ ok: false, error: "inviteInvalid" });
    db.event.findFirst.mockResolvedValue(null);
    await expect(actions.acceptCohostInvite("e1", cohostInviteKey({ id: "e1", inviteVersion: 0 }))).resolves.toMatchObject({ ok: false, error: "inviteInvalid" });
    expect(db.eventMember.upsert).not.toHaveBeenCalled();
  });

  it("removes a member of this event but never the owner", async () => {
    db.eventMember.deleteMany.mockResolvedValueOnce({ count: 1 });
    await expect(actions.removeMember("e1", "m2")).resolves.toMatchObject({ ok: true });
    expect(db.event.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { inviteVersion: { increment: 1 } } });
    expect(db.eventMember.deleteMany).toHaveBeenCalledWith({ where: { id: "m2", eventId: "e1", role: { not: "OWNER" } } });
    db.eventMember.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(actions.removeMember("e1", "owner-row")).resolves.toMatchObject({ ok: false, error: "notFound" });
  });
});
