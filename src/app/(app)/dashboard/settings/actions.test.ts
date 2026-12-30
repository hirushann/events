import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ updateTag }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/server/access", () => ({ requireUserId: async () => "u1" }));
const deleteAccountRecords = vi.fn();
vi.mock("@/server/account", () => ({ deleteAccount: deleteAccountRecords }));
const signOut = vi.fn();
const signIn = vi.fn();
vi.mock("@/server/auth", () => ({ signIn, signOut }));
const db = { user: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() } };
vi.mock("@/server/db", () => ({ db }));
const rateLimit = vi.fn(() => true);
vi.mock("@/server/rate-limit", () => ({ rateLimit }));
vi.mock("@/server/user-password", () => ({
  hashUserPassword: async (p: string) => `hashed:${p}`,
  checkUserPassword: async (p: string, hash: string | null) => hash === `hashed:${p}`,
}));

const { updateProfile, changePassword, deleteAccount } = await import("./actions");

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

beforeEach(() => {
  vi.clearAllMocks();
  rateLimit.mockReturnValue(true);
  db.user.findUniqueOrThrow.mockResolvedValue({ email: "host@example.com" });
  db.user.findUnique.mockImplementation(async ({ where }) => (where.id ? { passwordHash: "hashed:current pw" } : null));
});

describe("updateProfile", () => {
  it("changes the name without a password", async () => {
    await expect(updateProfile(null, form({ name: "Amaya P", email: "HOST@example.com", currentPassword: "" }))).resolves.toEqual({ ok: true, values: { name: "Amaya P", email: "host@example.com" } });
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: "u1" }, data: { name: "Amaya P" } });
  });

  it("needs the right current password to change the email, and a free address", async () => {
    const change = (currentPassword: string) => updateProfile(null, form({ name: "Amaya", email: "new@example.com", currentPassword }));
    await expect(change("")).resolves.toMatchObject({ fieldErrors: { currentPassword: "currentPasswordRequired" } });
    await expect(change("wrong")).resolves.toMatchObject({ fieldErrors: { currentPassword: "currentPasswordWrong" } });
    db.user.findUnique.mockImplementation(async ({ where }) => (where.id ? { passwordHash: "hashed:current pw" } : { id: "u2" }));
    await expect(change("current pw")).resolves.toMatchObject({ fieldErrors: { email: "emailTaken" } });
    expect(db.user.update).not.toHaveBeenCalled();

    db.user.findUnique.mockImplementation(async ({ where }) => (where.id ? { passwordHash: "hashed:current pw" } : null));
    await expect(change("current pw")).resolves.toMatchObject({ ok: true });
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: "u1" }, data: { name: "Amaya", email: "new@example.com", emailVerified: null } });
  });
});

describe("changePassword", () => {
  it("checks the current password, the new one's rules and the confirmation", async () => {
    await expect(changePassword(null, form({ currentPassword: "wrong", password: "new password", confirm: "new password" }))).resolves.toMatchObject({
      fieldErrors: { currentPassword: "currentPasswordWrong" },
    });
    await expect(changePassword(null, form({ currentPassword: "current pw", password: "short", confirm: "short" }))).resolves.toMatchObject({
      fieldErrors: { password: "passwordShort" },
    });
    await expect(changePassword(null, form({ currentPassword: "current pw", password: "new password", confirm: "other" }))).resolves.toMatchObject({
      fieldErrors: { confirm: "passwordMismatch" },
    });
    expect(db.user.update).not.toHaveBeenCalled();
    db.user.update.mockResolvedValueOnce({ email: "host@example.com" });
    await expect(changePassword(null, form({ currentPassword: "current pw", password: "new password", confirm: "new password" }))).rejects.toThrow("redirect:/dashboard/settings?flash=passwordChanged");
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { passwordHash: "hashed:new password", sessionVersion: { increment: 1 } }, // signs out other devices
      select: { email: true },
    });
    expect(signIn).toHaveBeenCalledWith("credentials", { email: "host@example.com", password: "new password", redirect: false });
  });

  it("rate-limits password guesses", async () => {
    rateLimit.mockReturnValue(false);
    await expect(changePassword(null, form({ currentPassword: "x", password: "new password", confirm: "new password" }))).resolves.toMatchObject({ error: "rateLimited" });
  });
});

describe("deleteAccount", () => {
  it("needs DELETE typed, then deletes, expires guest pages and signs out", async () => {
    await expect(deleteAccount(null, form({ confirm: "delete" }))).resolves.toMatchObject({ fieldErrors: { confirm: "confirmDelete" } });
    expect(deleteAccountRecords).not.toHaveBeenCalled();
    deleteAccountRecords.mockResolvedValue(["e1", "e2"]);
    await deleteAccount(null, form({ confirm: " DELETE " }));
    expect(deleteAccountRecords).toHaveBeenCalledWith("u1");
    expect(updateTag.mock.calls.map((c) => c[0])).toEqual(["event:e1", "event:e2"]);
    expect(signOut).toHaveBeenCalledWith({ redirectTo: "/" });
  });
});
