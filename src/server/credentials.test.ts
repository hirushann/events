import { beforeEach, describe, expect, it, vi } from "vitest";
import { registerSchema } from "@/lib/auth-schemas";

vi.mock("server-only", () => ({}));
const findUnique = vi.fn();
vi.mock("./db", () => ({ db: { user: { findUnique } } }));

const { hashUserPassword, checkUserPassword } = await import("./user-password");
const { authorizeCredentials, Disabled, InvalidLogin, RateLimited } = await import("./credentials");

const req = (ip: string) => new Request("http://localhost/api/auth/callback/credentials", { headers: { "x-forwarded-for": ip } });
let hash: string;

beforeEach(async () => {
  vi.clearAllMocks();
  hash ??= await hashUserPassword("correct horse battery");
  findUnique.mockResolvedValue({ id: "u1", name: "Dev", email: "dev@example.com", image: null, passwordHash: hash });
});

describe("password hashing", () => {
  it("uses bcrypt and verifies only the right password", async () => {
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(await checkUserPassword("correct horse battery", hash)).toBe(true);
    expect(await checkUserPassword("wrong", hash)).toBe(false);
    expect(await checkUserPassword("anything", null)).toBe(false); // magic-link-only account
  });
});

describe("authorizeCredentials", () => {
  it("returns the user for the right password, with the email normalised", async () => {
    await expect(authorizeCredentials({ email: " Dev@Example.com ", password: "correct horse battery" }, req("1.1.1.1"))).resolves.toEqual({
      id: "u1",
      name: "Dev",
      email: "dev@example.com",
      image: null,
    });
    expect(findUnique.mock.calls[0][0].where).toEqual({ email: "dev@example.com" });
  });

  it("refuses a disabled account, and says so only when the password is right", async () => {
    findUnique.mockResolvedValue({ id: "u1", name: "Dev", email: "dev@example.com", image: null, passwordHash: hash, disabledAt: new Date() });
    await expect(authorizeCredentials({ email: "dev@example.com", password: "correct horse battery" }, req("1.1.1.9"))).rejects.toBeInstanceOf(Disabled);
    await expect(authorizeCredentials({ email: "dev@example.com", password: "nope" }, req("1.1.1.9"))).rejects.toBeInstanceOf(InvalidLogin);
  });

  it("gives the same error for a wrong password and an unknown email", async () => {
    await expect(authorizeCredentials({ email: "dev@example.com", password: "nope" }, req("1.1.1.2"))).rejects.toBeInstanceOf(InvalidLogin);
    findUnique.mockResolvedValueOnce(null);
    await expect(authorizeCredentials({ email: "nobody@example.com", password: "nope" }, req("1.1.1.2"))).rejects.toBeInstanceOf(InvalidLogin);
    await expect(authorizeCredentials({ email: "not-an-email", password: "x" }, req("1.1.1.2"))).rejects.toBeInstanceOf(InvalidLogin);
  });

  it("rate-limits repeated attempts per email, before checking the password", async () => {
    const attempt = () => authorizeCredentials({ email: "target@example.com", password: "guess" }, req("2.2.2.2"));
    for (let i = 0; i < 10; i++) await expect(attempt()).rejects.toBeInstanceOf(InvalidLogin);
    await expect(attempt()).rejects.toBeInstanceOf(RateLimited);
    expect(findUnique).toHaveBeenCalledTimes(10);
  });
});

describe("registerSchema", () => {
  const base = { name: "Amaya", email: "Amaya@Example.com", password: "long enough", confirm: "long enough" };
  it("validates and normalises", () => {
    expect(registerSchema.parse(base)).toMatchObject({ email: "amaya@example.com" });
    const issue = (v: object) => registerSchema.safeParse({ ...base, ...v }).error?.issues[0];
    expect(issue({ confirm: "different" })).toMatchObject({ path: ["confirm"], message: "passwordMismatch" });
    expect(issue({ password: "short", confirm: "short" })).toMatchObject({ message: "passwordShort" });
    // bcrypt ignores bytes past 72: 25 Sinhala letters are 75 bytes.
    const long = "අ".repeat(25);
    expect(issue({ password: long, confirm: long })).toMatchObject({ message: "passwordLong" });
    expect(issue({ name: " " })).toMatchObject({ message: "nameRequired" });
  });
});
