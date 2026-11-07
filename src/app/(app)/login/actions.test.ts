import { CredentialsSignin } from "next-auth";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const signIn = vi.fn();
vi.mock("@/server/auth", () => ({ signIn, emailLinkEnabled: () => false, googleEnabled: () => false }));
const db = { user: { findUnique: vi.fn(), create: vi.fn() } };
vi.mock("@/server/db", () => ({ db }));
const rateLimit = vi.fn(() => true);
vi.mock("@/server/rate-limit", () => ({ rateLimit, clientIp: async () => "1.2.3.4" }));
vi.mock("@/server/user-password", () => ({ hashUserPassword: async (p: string) => `hashed:${p}` }));

const { register, signInWithPassword, signInWithEmail } = await import("./actions");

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

  it("creates the user with a hashed password and signs them in", async () => {
    signIn.mockRejectedValueOnce(new Error("NEXT_REDIRECT"));
    await expect(register(null, form(valid))).rejects.toThrow("NEXT_REDIRECT");
    expect(db.user.create).toHaveBeenCalledWith({ data: { name: "Amaya", email: "amaya@example.com", passwordHash: "hashed:long enough" } });
    expect(signIn.mock.calls[0][0]).toBe("credentials");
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
