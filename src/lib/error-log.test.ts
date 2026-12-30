import { describe, expect, it } from "vitest";
import { errorEntry, isControlFlow, scrub, sourceOf } from "./error-log";

describe("error log", () => {
  it("files a failed request by what Next was doing", () => {
    expect([sourceOf("render"), sourceOf("action"), sourceOf("route"), sourceOf("proxy"), sourceOf("new-thing")]).toEqual(["PAGE", "ACTION", "ROUTE", "PROXY", "ROUTE"]);
  });

  it("does not treat redirects and not-found as errors", () => {
    expect(isControlFlow(Object.assign(new Error("x"), { digest: "NEXT_REDIRECT;replace;/login;307;" }))).toBe(true);
    expect(isControlFlow(new Error("NEXT_NOT_FOUND"))).toBe(true);
    expect(isControlFlow(Object.assign(new Error("boom"), { digest: "1234567" }))).toBe(false);
    expect(isControlFlow("boom")).toBe(false);
  });

  it("takes passwords, tokens and phone numbers out", () => {
    expect(scrub("connect mysql://app:s3cret@db:3306/x failed")).toBe("connect mysql://***@db:3306/x failed");
    expect(scrub("Authorization: Bearer abc.def-123")).toBe("Authorization: Bearer ***");
    expect(scrub("GET /e/amaya?t=AbC123&lang=si")).toBe("GET /e/amaya?t=***&lang=si");
    expect(scrub("could not send to +94 77 123 4567")).toBe("could not send to [number]");
    expect(scrub("at line 120:15, took 3000 ms")).toBe("at line 120:15, took 3000 ms");
  });

  it("keeps the address without its query string, and cuts long text", () => {
    const e = errorEntry(new Error("m".repeat(600)), { source: "PAGE", place: "/e/[slug]/[[...lang]]", path: "/e/amaya?t=secret-token", method: "get" });
    expect(e.path).toBe("/e/amaya");
    expect(e.method).toBe("GET");
    expect(e.message).toHaveLength(500);
    expect(e.stack).not.toBeNull();
  });

  it("calls two errors the same when the place and the message match", () => {
    const a = errorEntry(new Error("Connection closed"), { source: "ACTION", place: "/dashboard", path: "/dashboard/events/1" });
    const b = errorEntry(new Error("Connection closed"), { source: "ACTION", place: "/dashboard", path: "/dashboard/events/2" });
    const c = errorEntry(new Error("Connection closed"), { source: "PAGE", place: "/dashboard" });
    expect(a.key).toBe(b.key);
    expect(a.key).not.toBe(c.key);
  });

  it("takes anything that was thrown", () => {
    expect(errorEntry("plain text", { source: "TASK" })).toMatchObject({ message: "plain text", stack: null, digest: null });
    expect(errorEntry({ code: 7 }, { source: "TASK" }).message).toBe('{"code":7}');
    expect(errorEntry(undefined, { source: "TASK" }).message).toBe("undefined");
    expect(errorEntry(Object.assign(new Error("x"), { digest: "998877" }), { source: "PAGE" }).digest).toBe("998877");
  });
});
