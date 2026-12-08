import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./user-password", () => ({ hashUserPassword: async (p: string) => `hashed:${p}` }));

// In-memory VerificationToken table, so single use and expiry are tested for real.
type Row = { identifier: string; token: string; expires: Date };
let tokens: Row[] = [];
const matches = (r: Row, w: { identifier?: string | { startsWith: string }; token?: string }) =>
  (w.token === undefined || r.token === w.token) &&
  (w.identifier === undefined || (typeof w.identifier === "string" ? r.identifier === w.identifier : r.identifier.startsWith(w.identifier.startsWith)));
const db = {
  user: { findFirst: vi.fn(), updateMany: vi.fn(), update: vi.fn((a: unknown) => ({ op: "user.update", a })) },
  event: { findMany: vi.fn(), update: vi.fn((a: unknown) => ({ op: "event.update", a })) },
  eventMember: { deleteMany: vi.fn((a: unknown) => ({ op: "eventMember.deleteMany", a })) },
  account: { deleteMany: vi.fn(() => ({ op: "account.deleteMany" })) },
  session: { deleteMany: vi.fn(() => ({ op: "session.deleteMany" })) },
  verificationToken: {
    findFirst: vi.fn(async ({ where }) => tokens.find((r) => matches(r, where)) ?? null),
    create: vi.fn(async ({ data }) => void tokens.push(data)),
    deleteMany: vi.fn(async ({ where }) => {
      const before = tokens.length;
      tokens = tokens.filter((r) => !matches(r, where));
      return { count: before - tokens.length };
    }),
  },
  $transaction: vi.fn(async (ops: unknown[]) => Promise.all(ops)),
};
vi.mock("./db", () => ({ db }));

const { createPasswordReset, resetPassword, resetTokenValid, deleteAccount, RESET_TTL_MS } = await import("./account");

const now = new Date("2026-11-08T10:00:00Z");
beforeEach(() => {
  vi.clearAllMocks();
  tokens = [];
  db.user.findFirst.mockResolvedValue({ id: "u1", email: "host@example.com" });
  db.user.updateMany.mockResolvedValue({ count: 1 });
});

describe("password reset", () => {
  it("issues a one-hour token, storing only its hash; a new request replaces the old link", async () => {
    const first = await createPasswordReset("host@example.com", now);
    expect(db.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { email: "host@example.com", deletedAt: null } }));
    expect(tokens).toHaveLength(1);
    expect(tokens[0].token).not.toBe(first!.token);
    expect(tokens[0].expires.getTime() - now.getTime()).toBe(RESET_TTL_MS);
    const second = await createPasswordReset("host@example.com", now);
    expect(tokens).toHaveLength(1);
    expect(await resetTokenValid(first!.token, now)).toBe(false);
    expect(await resetTokenValid(second!.token, now)).toBe(true);
  });

  it("returns null for unknown or deleted accounts", async () => {
    db.user.findFirst.mockResolvedValue(null);
    expect(await createPasswordReset("nobody@example.com", now)).toBeNull();
    expect(tokens).toHaveLength(0);
  });

  it("sets the password once; the link can't be reused", async () => {
    const { token } = (await createPasswordReset("host@example.com", now))!;
    expect(await resetPassword(token, "new password 1", now)).toBe(true);
    expect(db.user.updateMany).toHaveBeenCalledWith({
      where: { id: "u1", deletedAt: null },
      // Signs out every device, and the reset proves the inbox is theirs.
      data: { passwordHash: "hashed:new password 1", sessionVersion: { increment: 1 }, emailVerified: now },
    });
    expect(await resetPassword(token, "new password 2", now)).toBe(false);
    expect(db.user.updateMany).toHaveBeenCalledTimes(1);
  });

  it("rejects expired and made-up tokens", async () => {
    const { token } = (await createPasswordReset("host@example.com", now))!;
    const later = new Date(now.getTime() + RESET_TTL_MS + 1);
    expect(await resetTokenValid(token, later)).toBe(false);
    expect(await resetPassword(token, "new password 1", later)).toBe(false);
    expect(await resetPassword("not-a-real-token-at-all-xxxxxxxx", "new password 1", now)).toBe(false);
    expect(db.user.updateMany).not.toHaveBeenCalled();
  });
});

describe("deleteAccount", () => {
  it("soft-deletes owned events, drops memberships and anonymises the user", async () => {
    db.event.findMany.mockResolvedValue([{ id: "e1", slug: "amaya-dinuk" }]);
    const ids = await deleteAccount("u1", now);
    expect(ids).toEqual(["e1"]);
    expect(db.event.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { deletedAt: null, members: { some: { userId: "u1", role: "OWNER" } } } }));
    expect(db.event.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { deletedAt: expect.any(Date), slug: "amaya-dinuk--deleted-e1" } });
    expect(db.eventMember.deleteMany).toHaveBeenCalledWith({ where: { userId: "u1" } });
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { deletedAt: now, email: "deleted-u1@deleted.invalid", name: null, image: null, passwordHash: null, emailVerified: null },
    });
    expect(db.$transaction).toHaveBeenCalledTimes(1); // all or nothing
  });
});
