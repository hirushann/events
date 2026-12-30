import { describe, expect, it } from "vitest";
import { applyCoupon, couponProblem, couponSchema, endOfDay, normalizeCode } from "./coupons";

describe("coupons", () => {
  it("reads codes in capitals without spaces", () => {
    expect(normalizeCode(" wedding 10 ")).toBe("WEDDING10");
    expect(normalizeCode(undefined)).toBe("");
  });

  it("takes a percentage (rounded down to the rupee) or a fixed sum off, never more than the price", () => {
    expect(applyCoupon(4900, { kind: "PERCENT", value: 15 })).toEqual({ discount: 735, total: 4165 });
    expect(applyCoupon(4999, { kind: "PERCENT", value: 33 })).toEqual({ discount: 1649, total: 3350 });
    expect(applyCoupon(4900, { kind: "FIXED", value: 1000 })).toEqual({ discount: 1000, total: 3900 });
    expect(applyCoupon(4900, { kind: "FIXED", value: 9000 })).toEqual({ discount: 4900, total: 0 });
    expect(applyCoupon(4900, { kind: "PERCENT", value: 100 })).toEqual({ discount: 4900, total: 0 });
  });

  it("says why a coupon can't be used: unknown or switched off, expired, used up", () => {
    const now = new Date("2027-01-10T06:00:00Z");
    const coupon = { isActive: true, expiresAt: null, maxUses: null };
    expect(couponProblem(coupon, 500, now)).toBeNull();
    expect(couponProblem(null, 0, now)).toBe("couponUnknown");
    expect(couponProblem({ ...coupon, isActive: false }, 0, now)).toBe("couponUnknown");
    expect(couponProblem({ ...coupon, expiresAt: endOfDay("2027-01-09") }, 0, now)).toBe("couponExpired");
    expect(couponProblem({ ...coupon, expiresAt: endOfDay("2027-01-10") }, 0, now)).toBeNull(); // good through its last day
    expect(couponProblem({ ...coupon, maxUses: 3 }, 2, now)).toBeNull();
    expect(couponProblem({ ...coupon, maxUses: 3 }, 3, now)).toBe("couponUsedUp");
  });

  it("checks what the admin enters", () => {
    const parsed = couponSchema.safeParse({ code: "new year 20", kind: "PERCENT", value: "20", maxUses: "", expires: "" });
    expect(parsed.success && parsed.data).toEqual({ code: "NEWYEAR20", kind: "PERCENT", value: 20, maxUses: null, expires: null });
    const issues = (input: object) => {
      const r = couponSchema.safeParse({ code: "OK10", kind: "PERCENT", value: 10, maxUses: "", expires: "", ...input });
      return r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}:${i.message}`);
    };
    expect(issues({ value: 150 })).toContain("value:couponPercent");
    expect(issues({ kind: "FIXED", value: 150 })).toEqual([]);
    expect(issues({ code: "a!" })).toContain("code:couponCodeFormat");
    expect(issues({ value: 0 })).toContain("value:invalidNumber");
    expect(issues({ expires: "next week" })).toContain("expires:invalidDate");
  });
});
