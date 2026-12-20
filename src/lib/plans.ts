// Plans are bought per event. One place for what each costs and allows: the pricing page, checkout, the household
// limit and receipts all read from here.
import { z } from "zod";

export const PLANS = ["FREE", "ESSENTIAL", "SIGNATURE", "HERITAGE"] as const;
export type Plan = (typeof PLANS)[number];
export const PAID_PLANS = ["ESSENTIAL", "SIGNATURE", "HERITAGE"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];

// shortcut: placeholder prices (the owner has not confirmed final ones); checkout charges the LKR figure.
// `households`: the most households an event on the plan can hold; null = no limit.
export const PLAN_INFO: Record<PaidPlan, { key: "essential" | "signature" | "heritage"; LKR: number; USD: number; households: number | null; popular?: true }> = {
  ESSENTIAL: { key: "essential", LKR: 4900, USD: 19, households: 100 },
  SIGNATURE: { key: "signature", LKR: 12500, USD: 45, households: 400, popular: true },
  HERITAGE: { key: "heritage", LKR: 24000, USD: 89, households: null },
};

/** The plans ranked below `plan` (FREE < ESSENTIAL < SIGNATURE < HERITAGE). */
export const plansBelow = (plan: Plan): Plan[] => PLANS.slice(0, PLANS.indexOf(plan));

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
export const householdLimit = (plan: Plan): number | null => (plan === "FREE" ? null : PLAN_INFO[plan].households);

/** Can the event hold `adding` more households on its plan? */
export function hasRoom(plan: Plan, current: number, adding = 1): boolean {
  const limit = householdLimit(plan);
  return limit === null || current + adding <= limit;
}

/** Is the plan big enough for an event that already has this many households? */
export const planFits = (plan: PaidPlan, households: number) => hasRoom(plan, households, 0);

/**
 * What moving an event from its plan to `target` costs in LKR: the full price from FREE, the difference between
 * two paid plans. Null when it is not an upgrade (same plan or a smaller one).
 */
export function upgradePrice(current: Plan, target: PaidPlan): number | null {
  const paid = current === "FREE" ? 0 : PLAN_INFO[current].LKR;
  const price = PLAN_INFO[target].LKR - paid;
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
