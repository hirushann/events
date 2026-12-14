import { describe, expect, it } from "vitest";
import { hasRoom, householdLimit, planFits, planFromParam, upgradePrice } from "./plans";

describe("plans", () => {
  it("reads a plan from a query param, whatever the case, and rejects the rest", () => {
    expect(planFromParam("signature")).toBe("SIGNATURE");
    expect(planFromParam(" Heritage ")).toBe("HERITAGE");
    expect(planFromParam("free")).toBeNull();
    expect(planFromParam("gold")).toBeNull();
    expect(planFromParam(["essential"])).toBeNull();
  });

  it("caps households at 100 and 400, with no cap on Heritage or on an unpaid draft", () => {
    expect(householdLimit("ESSENTIAL")).toBe(100);
    expect(householdLimit("SIGNATURE")).toBe(400);
    expect(householdLimit("HERITAGE")).toBeNull();
    expect(householdLimit("FREE")).toBeNull();
  });

  it("has room up to the limit and not past it", () => {
    expect(hasRoom("ESSENTIAL", 99)).toBe(true);
    expect(hasRoom("ESSENTIAL", 100)).toBe(false);
    expect(hasRoom("ESSENTIAL", 90, 10)).toBe(true);
    expect(hasRoom("ESSENTIAL", 90, 11)).toBe(false);
    expect(hasRoom("HERITAGE", 5000, 500)).toBe(true);
  });

  it("only offers plans that fit the guest list already built", () => {
    expect(planFits("ESSENTIAL", 100)).toBe(true);
    expect(planFits("ESSENTIAL", 101)).toBe(false);
    expect(planFits("SIGNATURE", 101)).toBe(true);
  });

  it("charges the full price from free and the difference for an upgrade", () => {
    expect(upgradePrice("FREE", "SIGNATURE")).toBe(12500);
    expect(upgradePrice("ESSENTIAL", "SIGNATURE")).toBe(7600);
    expect(upgradePrice("SIGNATURE", "SIGNATURE")).toBeNull();
    expect(upgradePrice("HERITAGE", "ESSENTIAL")).toBeNull();
  });
});
