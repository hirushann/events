import { beforeEach, expect, it, vi } from "vitest";
import { DEFAULT_GUEST_PAGE } from "@/lib/guest-page";

vi.mock("server-only", () => ({}));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ updateTag }));
const requireEventAccess = vi.fn();
vi.mock("@/server/access", () => ({ requireEventAccess }));
vi.mock("@/server/guest", () => ({ eventTag: (id: string) => `event:${id}` }));
const db = { event: { update: vi.fn() } };
vi.mock("@/server/db", () => ({ db }));

const { saveGuestPage } = await import("./actions");

beforeEach(() => {
  vi.clearAllMocks();
  requireEventAccess.mockResolvedValue({ event: { id: "e1" }, role: "COHOST" });
});

it("saves valid settings as COHOST and expires the cached guest page", async () => {
  const page = { ...DEFAULT_GUEST_PAGE, welcome: "Hello" };
  await expect(saveGuestPage("e1", page)).resolves.toEqual({ ok: true, data: undefined });
  expect(requireEventAccess).toHaveBeenCalledWith("e1", "COHOST");
  expect(db.event.update.mock.calls[0][0]).toMatchObject({ where: { id: "e1" }, data: { page: { welcome: "Hello" } } });
  expect(updateTag).toHaveBeenCalledWith("event:e1");
});

it("rejects invalid settings without writing", async () => {
  await expect(saveGuestPage("e1", { ...DEFAULT_GUEST_PAGE, musicUrl: "http://evil.test/x.mp3" })).resolves.toMatchObject({ ok: false });
  expect(db.event.update).not.toHaveBeenCalled();
  expect(updateTag).not.toHaveBeenCalled();
});
