import { describe, expect, it } from "vitest";
import { PLAN_INFO, hasFeature, hasRoom, householdLimit, planFits, planFromParam, planHighlights, planWith, upgradePrice } from "./plans";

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

describe("plan features", () => {
  const info = structuredClone(PLAN_INFO);
  info.ESSENTIAL.features.seating = false;
  info.ESSENTIAL.features.cohosts = false;
  info.SIGNATURE.features.cohosts = false;
  for (const plan of ["ESSENTIAL", "SIGNATURE", "HERITAGE"] as const) info[plan].features.caterer = false;

  it("gives a paid event only what its plan includes", () => {
    expect(hasFeature("ESSENTIAL", "seating", info)).toBe(false);
    expect(hasFeature("SIGNATURE", "seating", info)).toBe(true);
    expect(hasFeature("HERITAGE", "cohosts", info)).toBe(true);
    expect(hasFeature("ESSENTIAL", "reminders", info)).toBe(true);
  });

  it("lets a draft try whatever some plan offers, and nothing that no plan does", () => {
    expect(hasFeature("FREE", "cohosts", info)).toBe(true);
    expect(hasFeature("FREE", "caterer", info)).toBe(false);
    expect(hasFeature("FREE", "seating")).toBe(true);
  });

  it("names the smallest plan with a feature", () => {
    expect([planWith("reminders", info), planWith("seating", info), planWith("cohosts", info), planWith("caterer", info)]).toEqual(["ESSENTIAL", "SIGNATURE", "HERITAGE", null]);
  });

  it("lists a larger plan as the one below plus what it adds", () => {
    expect(planHighlights("ESSENTIAL", info)).toEqual({ base: null, features: ["downloads", "reminders", "import"] });
    expect(planHighlights("SIGNATURE", info)).toEqual({ base: "ESSENTIAL", features: ["seating"] });
    expect(planHighlights("HERITAGE", info)).toEqual({ base: "SIGNATURE", features: ["cohosts"] });
    expect(planHighlights("SIGNATURE")).toEqual({ base: "ESSENTIAL", features: [] });
  });
});
