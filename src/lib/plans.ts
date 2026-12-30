// Plans are bought per event. One place for what each costs and allows: the pricing page, checkout, the household
// limit and receipts all read from here.
import { z } from "zod";

export const PLANS = ["FREE", "ESSENTIAL", "SIGNATURE", "HERITAGE"] as const;
export type Plan = (typeof PLANS)[number];
export const PAID_PLANS = ["ESSENTIAL", "SIGNATURE", "HERITAGE"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];

// These are the defaults: a platform admin can change prices, limits and each plan's features (Admin → Plans, stored as a Setting), so
// server code reads the live figures with `planInfo()` (src/server/settings.ts) and passes them to the helpers below.
// shortcut: placeholder prices (the owner has not confirmed final ones); checkout charges the LKR figure.
// `households`: the most households an event on the plan can hold; null = no limit.
/**
 * What a plan can switch on or off (Admin → Plans). Each is checked where it is used with `eventHas`
 * (src/server/features.ts); the names are `plans.features.*` and, on the home page, `marketing.pricing.features.*`.
 * A new one needs both names, a default here, and its gates.
 */
export const FEATURES = ["downloads", "reminders", "import", "seating", "caterer", "cohosts"] as const;
export type Feature = (typeof FEATURES)[number];
export type PlanFeatures = Record<Feature, boolean>;
const everyFeature = () => Object.fromEntries(FEATURES.map((f) => [f, true])) as PlanFeatures;

export const PLAN_INFO: Record<PaidPlan, { key: "essential" | "signature" | "heritage"; LKR: number; USD: number; households: number | null; features: PlanFeatures; popular?: true }> = {
  ESSENTIAL: { key: "essential", LKR: 4900, USD: 19, households: 100, features: everyFeature() },
  SIGNATURE: { key: "signature", LKR: 12500, USD: 45, households: 400, features: everyFeature(), popular: true },
  HERITAGE: { key: "heritage", LKR: 24000, USD: 89, households: null, features: everyFeature() },
};

export type PlanInfo = typeof PLAN_INFO;

/** The plans ranked below `plan` (FREE < ESSENTIAL < SIGNATURE < HERITAGE). */
export const plansBelow = (plan: Plan): Plan[] => PLANS.slice(0, PLANS.indexOf(plan));

/**
 * Does an event on `plan` get the feature? A FREE event is a draft that can't be published, so its host may try
 * whatever some plan offers; once it is on a paid plan, only that plan's features work.
 */
export const hasFeature = (plan: Plan, feature: Feature, info: PlanInfo = PLAN_INFO): boolean =>
  plan === "FREE" ? PAID_PLANS.some((p) => info[p].features[feature]) : info[plan].features[feature];

/** The smallest plan that includes the feature; null when no plan does. */
export const planWith = (feature: Feature, info: PlanInfo = PLAN_INFO): PaidPlan | null => PAID_PLANS.find((p) => info[p].features[feature]) ?? null;

/**
 * How a pricing card lists a plan: the smallest plan lists its features; each larger one says "everything in the
 * plan below" (`base`) and lists only what it adds.
 */
export function planHighlights(plan: PaidPlan, info: PlanInfo = PLAN_INFO): { base: PaidPlan | null; features: Feature[] } {
  const on = (p: PaidPlan) => FEATURES.filter((f) => info[p].features[f]);
  const below = PAID_PLANS[PAID_PLANS.indexOf(plan) - 1] ?? null;
  return below ? { base: below, features: on(plan).filter((f) => !info[below].features[f]) } : { base: null, features: on(plan) };
}

export const isPaidPlan = (value: unknown): value is PaidPlan => PAID_PLANS.includes(value as PaidPlan);

/** A plan from a URL or form (?plan=signature); anything else is null. */
export function planFromParam(value: unknown): PaidPlan | null {
  const plan = typeof value === "string" ? value.trim().toUpperCase() : "";
  return isPaidPlan(plan) ? plan : null;
}
export const planParam = (plan: PaidPlan) => PLAN_INFO[plan].key;

/**
 * Household cap for an event. FREE has none: an unpaid event is a draft the host is still building, and the
 * plan they pick at checkout must fit the list (see `planFits`).
 */
export const householdLimit = (plan: Plan, info: PlanInfo = PLAN_INFO): number | null => (plan === "FREE" ? null : info[plan].households);

/** Can the event hold `adding` more households on its plan? */
export function hasRoom(plan: Plan, current: number, adding = 1, info: PlanInfo = PLAN_INFO): boolean {
  const limit = householdLimit(plan, info);
  return limit === null || current + adding <= limit;
}

/** Is the plan big enough for an event that already has this many households? */
export const planFits = (plan: PaidPlan, households: number, info: PlanInfo = PLAN_INFO) => hasRoom(plan, households, 0, info);

/**
 * What moving an event from its plan to `target` costs in LKR: the full price from FREE, the difference between
 * two paid plans. Null when it is not an upgrade (same plan or a smaller one).
 */
export function upgradePrice(current: Plan, target: PaidPlan, info: PlanInfo = PLAN_INFO): number | null {
  const paid = current === "FREE" ? 0 : info[current].LKR;
  const price = info[target].LKR - paid;
  return price > 0 ? price : null;
}

const line = (max: number) => z.string().trim().min(1, "required").max(max, "tooLong");

/**
 * Payer details given at checkout and shown on the receipt. payments.lk needs only a name (the account email is
 * sent with it); the phone is optional. Address, city and country are kept for receipts of earlier payments.
 */
export const billingSchema = z.object({
  name: line(80),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\+?[0-9 ()-]{6,20}$/.test(v), "invalidPhone")
    .optional()
    .default(""),
  address: z.string().trim().max(200, "tooLong").optional(),
  city: z.string().trim().max(80, "tooLong").optional(),
  country: z.string().trim().max(60, "tooLong").optional(),
});
export type Billing = z.output<typeof billingSchema>;

export const checkoutSchema = billingSchema.extend({ plan: z.enum(PAID_PLANS) });

/** Payment.billing from the DB; null for payments made without it (manual credit top-ups) or malformed JSON. */
export function readBilling(json: unknown): Billing | null {
  const parsed = billingSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}
