import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("REDIRECT");
  }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));
const auth = vi.fn();
vi.mock("./auth", () => ({ auth }));
const findUnique = vi.fn();
vi.mock("./db", () => ({ db: { eventMember: { findUnique } } }));

const { requireEventAccess } = await import("./access");

const event = { id: "e1", deletedAt: null };
const member = (role: string, ev: object = event) => ({ role, side: null, event: ev });

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "u1" } });
});

it("redirects to login without a session", async () => {
  auth.mockResolvedValue(null);
  await expect(requireEventAccess("e1")).rejects.toThrow("REDIRECT");
  expect(findUnique).not.toHaveBeenCalled();
});

it("looks up membership for the current user only", async () => {
  findUnique.mockResolvedValue(member("HELPER"));
  await expect(requireEventAccess("e1")).resolves.toMatchObject({ event, role: "HELPER" });
  expect(findUnique.mock.calls[0][0].where).toEqual({ eventId_userId: { eventId: "e1", userId: "u1" } });
});

it("404s for non-members and soft-deleted events", async () => {
  findUnique.mockResolvedValue(null);
  await expect(requireEventAccess("e1")).rejects.toThrow("NOT_FOUND");
  findUnique.mockResolvedValue(member("OWNER", { ...event, deletedAt: new Date() }));
  await expect(requireEventAccess("e1")).rejects.toThrow("NOT_FOUND");
});

it("enforces the role hierarchy OWNER > COHOST > HELPER", async () => {
  const cases: [string, string, boolean][] = [
    ["HELPER", "HELPER", true],
    ["HELPER", "COHOST", false],
    ["COHOST", "COHOST", true],
    ["COHOST", "OWNER", false],
    ["OWNER", "OWNER", true],
    ["OWNER", "HELPER", true],
  ];
  for (const [role, minRole, allowed] of cases) {
    findUnique.mockResolvedValue(member(role));
    const result = requireEventAccess("e1", minRole as never);
    if (allowed) await expect(result).resolves.toMatchObject({ role });
    else await expect(result).rejects.toThrow("NOT_FOUND");
  }
});
