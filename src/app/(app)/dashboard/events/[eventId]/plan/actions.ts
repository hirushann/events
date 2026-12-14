"use server";

import { checkoutSchema, PLAN_INFO, planFits, upgradePrice } from "@/lib/plans";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { checkoutRequest, payhereConfig, paymentsEnabled } from "@/server/payhere";

export type Checkout = { action: string; fields: Record<string, string> };

/**
 * Starts paying for a plan: records a PENDING Payment and returns the signed form the browser posts to PayHere.
 * The event's plan changes only when PayHere's notification arrives (src/server/billing.ts).
 */
export async function startCheckout(eventId: unknown, input: unknown): Promise<Result<Checkout>> {
  // Owner only: it spends money in the owner's name.
  const { event, userId } = await requireEventAccess(typeof eventId === "string" ? eventId : "", "OWNER");
  const config = payhereConfig();
  if (!config || !paymentsEnabled()) return fail("paymentsOff");
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { plan, ...billing } = parsed.data;

  const amount = upgradePrice(event.plan, plan);
  if (amount === null) return fail("notAnUpgrade", "plan");
  const households = await db.household.count({ where: { eventId: event.id, deletedAt: null } });
  if (!planFits(plan, households)) return fail("planTooSmall", "plan");

  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  const payment = await db.payment.create({
    data: { userId, eventId: event.id, plan, amount, currency: "LKR", provider: "payhere", billing },
    select: { id: true },
  });
  return ok(
    checkoutRequest(config, {
      id: payment.id,
      amount,
      currency: "LKR",
      item: `${event.title}: ${PLAN_INFO[plan].key} plan`,
      eventId: event.id,
      email: user.email,
      billing,
    }),
  );
}
