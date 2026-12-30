import { describe, expect, it } from "vitest";
import { PLAN_INFO, hasRoom, upgradePrice } from "./plans";
import { plansSchema, readSettings, supportSchema } from "./settings";

const plans = {
  ESSENTIAL: { LKR: 5000, USD: 20, households: 150 },
  SIGNATURE: { LKR: 13000, USD: 48, households: 500 },
  HERITAGE: { LKR: 25000, USD: 90, households: null },
};

describe("settings", () => {
  it("falls back to the plans in code when nothing, or something broken, is stored", () => {
    expect(readSettings([])).toEqual({ plans: PLAN_INFO, support: null, signupsOpen: true });
    expect(readSettings([{ key: "plans", value: { ESSENTIAL: { LKR: "free" } } }, { key: "signups", value: "no" }])).toMatchObject({ plans: PLAN_INFO, signupsOpen: true });
  });

  it("lays stored prices and limits over the plans, keeping each plan's name and popular mark", () => {
    const s = readSettings([{ key: "plans", value: plans }, { key: "support", value: { whatsapp: "+94 77 123 4567", email: "" } }, { key: "signups", value: { open: false } }]);
    expect(s.plans.SIGNATURE).toEqual({ key: "signature", LKR: 13000, USD: 48, households: 500, popular: true, features: PLAN_INFO.SIGNATURE.features });
    expect(s.support).toEqual({ whatsapp: "+94 77 123 4567", email: "" });
    expect(s.signupsOpen).toBe(false);
    // the helpers use the live figures when given them
    expect(upgradePrice("ESSENTIAL", "SIGNATURE", s.plans)).toBe(8000);
    expect(hasRoom("ESSENTIAL", 120, 1, s.plans)).toBe(true);
    expect(hasRoom("ESSENTIAL", 120)).toBe(false);
  });

  it("reads form text as numbers and a blank limit as no limit", () => {
    const parsed = plansSchema.safeParse({ ...plans, HERITAGE: { LKR: "25000", USD: "90", households: "" } });
    expect(parsed.success && parsed.data.HERITAGE).toEqual({ LKR: 25000, USD: 90, households: null, features: PLAN_INFO.HERITAGE.features });
  });

  it("refuses a plan that costs no more, or holds less, than the one below it", () => {
    const cheaper = plansSchema.safeParse({ ...plans, SIGNATURE: { ...plans.SIGNATURE, LKR: 5000 } });
    expect(cheaper.success ? [] : cheaper.error.issues.map((i) => [i.path.join("."), i.message])).toContainEqual(["SIGNATURE.LKR", "priceOrder"]);
    const smaller = plansSchema.safeParse({ ...plans, HERITAGE: { ...plans.HERITAGE, households: 300 } });
    expect(smaller.success ? [] : smaller.error.issues.map((i) => [i.path.join("."), i.message])).toContainEqual(["HERITAGE.households", "limitOrder"]);
    expect(plansSchema.safeParse({ ...plans, ESSENTIAL: { LKR: 0, USD: 20, households: 150 } }).success).toBe(false);
  });

  it("accepts a blank support contact and refuses a malformed one", () => {
    expect(supportSchema.safeParse({ whatsapp: "", email: "" }).success).toBe(true);
    expect(supportSchema.safeParse({ whatsapp: "call me", email: "" }).success).toBe(false);
    expect(supportSchema.safeParse({ whatsapp: "", email: "not-an-email" }).success).toBe(false);
  });

  it("keeps every feature on for plans saved before features existed, and reads the ones switched off", () => {
    expect(readSettings([{ key: "plans", value: plans }]).plans.ESSENTIAL.features).toEqual(PLAN_INFO.ESSENTIAL.features);
    const s = readSettings([{ key: "plans", value: { ...plans, ESSENTIAL: { ...plans.ESSENTIAL, features: { seating: false } } } }]);
    expect(s.plans.ESSENTIAL.features).toMatchObject({ seating: false, reminders: true, downloads: true });
    expect(s.plans.SIGNATURE.features.seating).toBe(true);
  });

  it("refuses a larger plan that lacks a feature the plan below has", () => {
    const off = plansSchema.safeParse({ ...plans, SIGNATURE: { ...plans.SIGNATURE, features: { seating: false } } });
    expect(off.success ? [] : off.error.issues.map((i) => [i.path.join("."), i.message])).toContainEqual(["SIGNATURE.features.seating", "featureOrder"]);
    expect(plansSchema.safeParse({ ...plans, ESSENTIAL: { ...plans.ESSENTIAL, features: { seating: false } }, SIGNATURE: { ...plans.SIGNATURE, features: { seating: false } } }).success).toBe(true);
  });
});
