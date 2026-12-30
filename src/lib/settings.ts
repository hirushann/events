// Platform-wide values a platform admin can change without a deploy. Stored one row per key in `Setting`; anything
// missing or malformed falls back to the default here, so the site never breaks on a bad row.
import { z } from "zod";
import { FEATURES, PAID_PLANS, PLAN_INFO, type PaidPlan, type PlanInfo } from "./plans";

const price = (max: number) => z.coerce.number("invalidNumber").int("invalidNumber").min(1, "invalidNumber").max(max, "invalidNumber");
// A feature that is not mentioned is on: rows saved before features existed, or before a new feature was added.
const on = z.boolean().default(true);
const featuresSchema = z.object({ downloads: on, reminders: on, import: on, seating: on, caterer: on, cohosts: on }).prefault({});
const planSchema = z.object({
  features: featuresSchema,
  LKR: price(10_000_000),
  USD: price(100_000),
  // Most households an event on the plan can hold; blank (null) = no limit.
  households: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.coerce.number("invalidNumber").int("invalidNumber").min(1, "invalidNumber").max(1_000_000, "invalidNumber").nullable()),
});

/**
 * Prices, household limits and features for the three paid plans. Each plan must cost more, hold at least as much
 * and include every feature of the one below it: an upgrade is charged as the difference between two prices, and a
 * plan only ever moves up.
 */
export const plansSchema = z
  .object({ ESSENTIAL: planSchema, SIGNATURE: planSchema, HERITAGE: planSchema })
  .superRefine((plans, ctx) => {
    for (let i = 1; i < PAID_PLANS.length; i++) {
      const [below, plan] = [plans[PAID_PLANS[i - 1]], plans[PAID_PLANS[i]]];
      for (const currency of ["LKR", "USD"] as const) {
        if (plan[currency] <= below[currency]) ctx.addIssue({ code: "custom", path: [PAID_PLANS[i], currency], message: "priceOrder" });
      }
      if ((plan.households ?? Infinity) < (below.households ?? Infinity)) ctx.addIssue({ code: "custom", path: [PAID_PLANS[i], "households"], message: "limitOrder" });
      for (const feature of FEATURES) {
        if (below.features[feature] && !plan.features[feature]) ctx.addIssue({ code: "custom", path: [PAID_PLANS[i], "features", feature], message: "featureOrder" });
      }
    }
  });
export type PlanSettings = z.output<typeof plansSchema>;

/** Support contact shown in the footer, the help menu and after a payment problem. Blank = not shown. */
export const supportSchema = z.object({
  whatsapp: z.string().trim().max(30, "tooLong").refine((v) => v === "" || /^\+?[0-9 ()-]{6,20}$/.test(v), "invalidPhone"),
  email: z.string().trim().max(120, "tooLong").refine((v) => v === "" || /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(v), "invalidEmail"),
});
export const signupsSchema = z.object({ open: z.boolean() });

export const SETTING_KEYS = ["plans", "support", "signups"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

export type Settings = {
  plans: PlanInfo;
  /** Null when the admin has not set it: the SUPPORT_* environment values are used. */
  support: z.output<typeof supportSchema> | null;
  signupsOpen: boolean;
};

/** The stored figures laid over the plans in code (which keep each plan's name key and "popular" mark). */
export function planInfoFrom(stored: PlanSettings | null): PlanInfo {
  if (!stored) return PLAN_INFO;
  return Object.fromEntries(PAID_PLANS.map((plan) => [plan, { ...PLAN_INFO[plan], ...stored[plan] }])) as Record<PaidPlan, PlanInfo[PaidPlan]> as PlanInfo;
}

/** Settings from the `Setting` rows; a missing or malformed row gives that setting's default. */
export function readSettings(rows: { key: string; value: unknown }[]): Settings {
  const value = (key: SettingKey) => rows.find((r) => r.key === key)?.value;
  const plans = plansSchema.safeParse(value("plans"));
  const support = supportSchema.safeParse(value("support"));
  const signups = signupsSchema.safeParse(value("signups"));
  return {
    plans: planInfoFrom(plans.success ? plans.data : null),
    support: support.success ? support.data : null,
    signupsOpen: signups.success ? signups.data.open : true,
  };
}
