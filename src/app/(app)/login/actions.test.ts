import { CredentialsSignin } from "next-auth";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const signIn = vi.fn();
vi.mock("@/server/auth", () => ({ signIn, emailLinkEnabled: () => false, googleEnabled: () => false }));
const db = { user: { findUnique: vi.fn(), create: vi.fn() } };
vi.mock("@/server/db", () => ({ db }));
const rateLimit = vi.fn(() => true);
vi.mock("@/server/rate-limit", () => ({ rateLimit, clientIp: async () => "1.2.3.4" }));
const signupsOpen = vi.fn(() => true);
vi.mock("@/server/settings", () => ({ getSettings: async () => ({ signupsOpen: signupsOpen() }) }));
vi.mock("@/server/user-password", () => ({ hashUserPassword: async (p: string) => `hashed:${p}` }));

const createPasswordReset = vi.fn();
const resetPassword = vi.fn();
vi.mock("@/server/account", () => ({ createPasswordReset, resetPassword }));
const sendEmail = vi.fn();
vi.mock("@/server/email", () => ({ sendEmail, simpleHtml: () => "<html>" }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`REDIRECT ${url}`); } }));

const { register, signInWithPassword, signInWithEmail, requestPasswordReset, resetPasswordWithToken } = await import("./actions");

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
class Coded extends CredentialsSignin {
  constructor(readonly code: string) {
    super();
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  rateLimit.mockReturnValue(true);
  db.user.findUnique.mockResolvedValue(null);
});

describe("signInWithPassword", () => {
  it("signs in through the Credentials provider with a safe redirect", async () => {
    signIn.mockRejectedValueOnce(new Error("NEXT_REDIRECT")); // success = redirect
    await expect(signInWithPassword(null, form({ email: "Dev@Example.com", password: "pw12345678", callbackUrl: "//evil.com" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(signIn).toHaveBeenCalledWith("credentials", { email: "dev@example.com", password: "pw12345678", redirectTo: "/dashboard/events" });
  });

  it("shows clear errors: wrong details, too many attempts, missing fields", async () => {
    signIn.mockRejectedValueOnce(new Coded("invalid_credentials"));
    await expect(signInWithPassword(null, form({ email: "dev@example.com", password: "x" }))).resolves.toMatchObject({ ok: false, error: "invalidCredentials", values: { email: "dev@example.com" } });
    signIn.mockRejectedValueOnce(new Coded("rate_limited"));
    await expect(signInWithPassword(null, form({ email: "dev@example.com", password: "x" }))).resolves.toMatchObject({ error: "rateLimited" });
    await expect(signInWithPassword(null, form({ email: "nope", password: "" }))).resolves.toMatchObject({ fieldErrors: { email: "invalidEmail", password: "passwordRequired" } });
  });
});

describe("register", () => {
  const valid = { name: "Amaya", email: "amaya@example.com", password: "long enough", confirm: "long enough" };

  it("creates nobody while the admin has sign-ups switched off", async () => {
    signupsOpen.mockReturnValueOnce(false);
    await expect(register(null, form(valid))).resolves.toMatchObject({ ok: false, error: "signupsClosed" });
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("creates the user with a hashed password and signs them in", async () => {
    signIn.mockRejectedValueOnce(new Error("NEXT_REDIRECT"));
    await expect(register(null, form(valid))).rejects.toThrow("NEXT_REDIRECT");
    expect(db.user.create).toHaveBeenCalledWith({ data: { name: "Amaya", email: "amaya@example.com", passwordHash: "hashed:long enough", intendedPlan: null, signupSource: null } });
    expect(signIn.mock.calls[0][0]).toBe("credentials");
  });

  it("stores the plan chosen on the pricing page, and ignores a made-up one", async () => {
    signIn.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(register(null, form({ ...valid, plan: "signature" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(db.user.create.mock.calls.at(-1)![0].data.intendedPlan).toBe("SIGNATURE");
    await expect(register(null, form({ ...valid, plan: "platinum" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(db.user.create.mock.calls.at(-1)![0].data.intendedPlan).toBeNull();
    signIn.mockReset();
  });

  it("refuses taken emails, mismatched passwords and too many sign-ups", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: "u1" });
    await expect(register(null, form(valid))).resolves.toMatchObject({ fieldErrors: { email: "emailTaken" }, values: { name: "Amaya" } });
    await expect(register(null, form({ ...valid, confirm: "other" }))).resolves.toMatchObject({ fieldErrors: { confirm: "passwordMismatch" } });
    rateLimit.mockReturnValueOnce(false);
    await expect(register(null, form(valid))).resolves.toMatchObject({ error: "rateLimited" });
    expect(db.user.create).not.toHaveBeenCalled();
  });
});

it("keeps magic links off unless enabled", async () => {
  await expect(signInWithEmail(null, form({ email: "dev@example.com" }))).resolves.toMatchObject({ ok: false });
  expect(signIn).not.toHaveBeenCalled();
});

describe("requestPasswordReset", () => {
  it("emails a link for a known account and answers the same for an unknown one", async () => {
    createPasswordReset.mockResolvedValueOnce({ email: "dev@example.com", token: "tok123" });
    await expect(requestPasswordReset(null, form({ email: " Dev@Example.com " }))).resolves.toEqual({ ok: true });
    expect(createPasswordReset).toHaveBeenCalledWith("dev@example.com");
    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({ to: "dev@example.com", text: expect.stringContaining("/reset-password?token=tok123") }));

    createPasswordReset.mockResolvedValueOnce(null);
    sendEmail.mockClear();
    await expect(requestPasswordReset(null, form({ email: "nobody@example.com" }))).resolves.toEqual({ ok: true });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("validates the email and rate-limits", async () => {
    await expect(requestPasswordReset(null, form({ email: "nope" }))).resolves.toMatchObject({ fieldErrors: { email: "invalidEmail" } });
    rateLimit.mockReturnValue(false);
    await expect(requestPasswordReset(null, form({ email: "dev@example.com" }))).resolves.toMatchObject({ error: "rateLimited" });
    expect(createPasswordReset).not.toHaveBeenCalled();
  });

  it("still answers ok if the email can't be sent", async () => {
    createPasswordReset.mockResolvedValueOnce({ email: "dev@example.com", token: "tok123" });
    sendEmail.mockRejectedValueOnce(new Error("Resend down"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(requestPasswordReset(null, form({ email: "dev@example.com" }))).resolves.toEqual({ ok: true });
    error.mockRestore();
  });
});

describe("resetPasswordWithToken", () => {
  const token = "x".repeat(43);
  it("sets the password and sends the host to sign in", async () => {
    resetPassword.mockResolvedValueOnce(true);
    await expect(resetPasswordWithToken(null, form({ token, password: "new password", confirm: "new password" }))).rejects.toThrow("REDIRECT /login?reset=1");
    expect(resetPassword).toHaveBeenCalledWith(token, "new password");
  });

  it("explains an expired or used link, and checks the new password", async () => {
    resetPassword.mockResolvedValueOnce(false);
    await expect(resetPasswordWithToken(null, form({ token, password: "new password", confirm: "new password" }))).resolves.toMatchObject({ error: "resetInvalid" });
    await expect(resetPasswordWithToken(null, form({ token: "short", password: "new password", confirm: "new password" }))).resolves.toMatchObject({ error: "resetInvalid" });
    await expect(resetPasswordWithToken(null, form({ token, password: "new password", confirm: "other" }))).resolves.toMatchObject({ fieldErrors: { confirm: "passwordMismatch" } });
  });
});
