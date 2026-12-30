import { describe, expect, it } from "vitest";
import { listHref, listQuery, pageRange, dailyCounts } from "./admin";

describe("admin lists", () => {
  it("reads a search, a status and a page", () => {
    expect(listQuery({ q: "  perera ", status: "paid", page: "3" }, ["PAID", "PENDING"])).toEqual({ q: "perera", status: "PAID", page: 3, skip: 100, take: 50 });
  });

  it("falls back to everything, first page, for anything malformed", () => {
    expect(listQuery({ q: ["a", "b"], status: "nonsense", page: "-2" }, ["PAID"])).toMatchObject({ q: "a", status: null, page: 1, skip: 0 });
    expect(listQuery({ page: "1e9" })).toMatchObject({ page: 1 });
    expect(listQuery({ page: "0" })).toMatchObject({ page: 1 });
    expect(listQuery({ q: "x".repeat(500) }).q).toHaveLength(100);
  });

  it("builds links without default values", () => {
    expect(listHref("/dashboard/admin/users", {})).toBe("/dashboard/admin/users");
    expect(listHref("/dashboard/admin/payments", { q: "a b", status: "PAID", page: 2 })).toBe("/dashboard/admin/payments?q=a+b&status=paid&page=2");
  });

  it("says which rows a page shows", () => {
    expect(pageRange(2, 120)).toEqual({ from: 51, to: 100, pages: 3, prev: 1, next: 3 });
    expect(pageRange(3, 120)).toMatchObject({ from: 101, to: 120, next: null });
    expect(pageRange(1, 0)).toEqual({ from: 0, to: 0, pages: 1, prev: null, next: null });
    // A page past the end (rows were deleted since) still offers the way back.
    expect(pageRange(9, 120)).toMatchObject({ prev: 3, next: null });
  });

  it("counts dates by Sri Lankan day, oldest first, with empty days as zero", () => {
    const now = new Date("2026-12-30T10:00:00Z");
    // 19:00 UTC on the 29th is already the 30th in Colombo
    const daily = dailyCounts([new Date("2026-12-29T19:00:00Z"), new Date("2026-12-30T05:00:00Z"), new Date("2026-12-28T06:00:00Z"), new Date("2026-11-01T00:00:00Z")], 3, now);
    expect(daily).toEqual([{ day: "2026-12-28", count: 1 }, { day: "2026-12-29", count: 0 }, { day: "2026-12-30", count: 2 }]);
  });
});
