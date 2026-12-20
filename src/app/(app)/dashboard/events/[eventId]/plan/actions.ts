"use server";

import { updateTag } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { checkoutSchema, planFits, upgradePrice } from "@/lib/plans";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { requireEventAccess } from "@/server/access";
import { applyLkPayment } from "@/server/billing";
import { db } from "@/server/db";
import { eventTag } from "@/server/guest";
import { createCheckout, paymentsLkConfig, PROVIDER, retrievePayment } from "@/server/paymentslk";

/**
 * Starts paying for a plan: records a PENDING Payment, creates a payments.lk checkout for it and returns the
 * hosted page's address. The event's plan changes only once the payment is confirmed (src/server/billing.ts).
 */
export async function startCheckout(eventId: unknown, input: unknown): Promise<Result<{ url: string }>> {
  // Owner only: it spends money in the owner's name.
  const { event, userId } = await requireEventAccess(typeof eventId === "string" ? eventId : "", "OWNER");
  const config = paymentsLkConfig();
  if (!config) return fail("paymentsOff");
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { plan, ...billing } = parsed.data;

  const amount = upgradePrice(event.plan, plan);
  if (amount === null) return fail("notAnUpgrade", "plan");
  const households = await db.household.count({ where: { eventId: event.id, deletedAt: null } });
  if (!planFits(plan, households)) return fail("planTooSmall", "plan");

  // One payment at a time: if an earlier checkout for this event went through, or is still being processed, a second
  // one would charge the host twice. Checkouts close after 30 minutes, so only recent ones can still be paid.
  const recent = await db.payment.findMany({
    where: { eventId: event.id, provider: PROVIDER, status: "PENDING", providerRef: { not: null }, createdAt: { gt: new Date(Date.now() - 35 * 60_000) } },
    select: { providerRef: true },
  });
  for (const earlier of recent) {
    const p = await retrievePayment(config, earlier.providerRef!).catch(() => null);
    if (!p) continue;
    if (p.status === "succeeded") {
      const changed = await applyLkPayment(p, config.mode);
      if (changed) updateTag(eventTag(changed.eventId));
      return fail("alreadyPaid");
    }
    if (p.status === "processing") return fail("paymentInProgress");
  }

  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  const t = await getTranslations("plans");
  const payment = await db.payment.create({
    data: { userId, eventId: event.id, plan, amount, currency: "LKR", provider: PROVIDER, billing },
    select: { id: true },
  });
  try {
    const checkout = await createCheckout(config, {
      reference: payment.id,
      amount,
      description: `${event.title}: ${t("planItem", { plan: t(`names.${plan}`) })}`,
      eventId: event.id,
      locale: await getLocale(),
      customer: { name: billing.name, email: user.email, phone: billing.phone },
    });
    await db.payment.update({ where: { id: payment.id }, data: { providerRef: checkout.payment.id } });
    return ok({ url: checkout.url });
  } catch (error) {
    console.error("[payments.lk] checkout failed", error);
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
    return fail("paymentsError");
  }
}

/**
 * Called by the plan page while a payment the host just returned from is still PENDING: reads the payment from
 * payments.lk (the return URL proves nothing) and applies it, so the plan changes without waiting for the webhook.
 */
export async function confirmPayment(eventId: unknown, paymentId: unknown): Promise<Result<{ status: string }>> {
  const { event, userId } = await requireEventAccess(typeof eventId === "string" ? eventId : "", "COHOST");
  if (typeof paymentId !== "string") return fail("notFound");
  const payment = await db.payment.findFirst({
    where: { id: paymentId, eventId: event.id, userId, provider: PROVIDER },
    select: { status: true, providerRef: true },
  });
  if (!payment) return fail("notFound");
  const config = paymentsLkConfig();
  if (payment.status !== "PENDING" || !payment.providerRef || !config) return ok({ status: payment.status });
  try {
    const changed = await applyLkPayment(await retrievePayment(config, payment.providerRef), config.mode);
    if (changed) updateTag(eventTag(changed.eventId));
  } catch (error) {
    console.error("[payments.lk] reading the payment failed", error); // the webhook will still settle it
  }
  const now = await db.payment.findUniqueOrThrow({ where: { id: paymentId }, select: { status: true } });
  return ok({ status: now.status });
}
