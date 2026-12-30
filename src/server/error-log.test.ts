import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.unmock("@/server/error-log");
const db = { errorLog: { upsert: vi.fn(), deleteMany: vi.fn() } };
vi.mock("./db", () => ({ db }));

const { recordError, reportError } = await import("./error-log");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("recording errors", () => {
  it("keeps a new error and, at that moment, drops old ones", async () => {
    db.errorLog.upsert.mockResolvedValue({ count: 1 });
    await recordError(new Error("boom"), { source: "PAGE", place: "/dashboard", path: "/dashboard?x=1", method: "GET" });
    const [call] = db.errorLog.upsert.mock.calls[0];
    expect(call.create).toMatchObject({ source: "PAGE", message: "boom", path: "/dashboard", method: "GET", fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(call.create).not.toHaveProperty("key");
    expect(call.update).toMatchObject({ count: { increment: 1 } });
    expect(db.errorLog.deleteMany).toHaveBeenCalledTimes(1);
  });

  it("only counts an error it has seen before", async () => {
    db.errorLog.upsert.mockResolvedValue({ count: 4 });
    await recordError(new Error("boom"), { source: "PAGE" });
    await recordError(new Error("boom"), { source: "PAGE" });
    expect(db.errorLog.upsert.mock.calls[0][0].where).toEqual(db.errorLog.upsert.mock.calls[1][0].where);
    expect(db.errorLog.deleteMany).not.toHaveBeenCalled();
  });

  it("leaves redirects and not-found out", async () => {
    await recordError(Object.assign(new Error("x"), { digest: "NEXT_NOT_FOUND" }), { source: "PAGE" });
    expect(db.errorLog.upsert).not.toHaveBeenCalled();
  });

  it("never throws, even when the log can't be written", async () => {
    db.errorLog.upsert.mockRejectedValue(new Error("database is down"));
    await expect(reportError("[card] render failed", new Error("no chromium"))).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledTimes(2); // the error itself, then that it could not be kept
  });
});
