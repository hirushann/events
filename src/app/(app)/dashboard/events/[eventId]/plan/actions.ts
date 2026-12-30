"use server";

import { updateTag } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { checkoutSchema, isPaidPlan, planFits, plansBelow, upgradePrice } from "@/lib/plans";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { requireEventAccess } from "@/server/access";
import { applyLkPayment } from "@/server/billing";
import { priceWithCoupon } from "@/server/coupons";
import { db } from "@/server/db";
import { eventTag } from "@/server/guest";
import { createCheckout, paymentsLkConfig, PROVIDER, retrievePayment } from "@/server/paymentslk";
import { planInfo } from "@/server/settings";
import { reportError } from "@/server/error-log";

const COUPON_PROVIDER = "coupon"; // a plan given in full by a coupon: no card payment behind it

/**
 * Shows the host what a coupon does to the price of `plan` before they pay: `{ code, discount, total }` in rupees.
 * Nothing is saved; startCheckout prices it again.
 */
export async function checkCoupon(eventId: unknown, plan: unknown, code: unknown): Promise<Result<{ code: string; discount: number; total: number }>> {
  const { event } = await requireEventAccess(typeof eventId === "string" ? eventId : "", "OWNER");
  if (!isPaidPlan(plan)) return fail("invalid");
  if (typeof code !== "string" || !code.trim()) return fail("required", "coupon");
  const price = upgradePrice(event.plan, plan, await planInfo());
  if (price === null) return fail("notAnUpgrade", "plan");
  const priced = await priceWithCoupon(code, price);
  if (!priced.ok) return fail(priced.error, "coupon");
  return ok({ code: priced.coupon.code, discount: priced.discount, total: priced.total });
}

/**
 * Starts paying for a plan: records a PENDING Payment, creates a payments.lk checkout for it and returns the
 * hosted page's address. The event's plan changes only once the payment is confirmed (src/server/billing.ts).
 */
export async function startCheckout(eventId: unknown, input: unknown): Promise<Result<{ url: string }>> {
  // Owner only: it spends money in the owner's name.
  const { event, userId } = await requireEventAccess(typeof eventId === "string" ? eventId : "", "OWNER");
  const config = paymentsLkConfig();
  if (!config) return fail("paymentsOff");
  const parsed = checkoutSchema.extend({ coupon: z.string().trim().max(40).optional() }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { plan, coupon: code, ...billing } = parsed.data;

  const info = await planInfo(); // the prices and limits as the admin has them now
  const price = upgradePrice(event.plan, plan, info);
  if (price === null) return fail("notAnUpgrade", "plan");
  const households = await db.household.count({ where: { eventId: event.id, deletedAt: null } });
  if (!planFits(plan, households, info)) return fail("planTooSmall", "plan");
  // The coupon is priced again here: what the page showed is only a preview.
  const priced = code ? await priceWithCoupon(code, price) : null;
  if (priced && !priced.ok) return fail(priced.error, "coupon");
  const amount = priced ? priced.total : price;
  const couponData = priced ? { couponId: priced.coupon.id, discount: priced.discount } : {};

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

  // A coupon that covers the whole price: there is nothing to charge, so the plan is given here and now, with a
  // paid receipt of LKR 0 that carries the coupon. Upward only, like any payment.
  if (amount === 0) {
    const free = await db.$transaction(async (tx) => {
      const row = await tx.payment.create({
        data: { userId, eventId: event.id, plan, amount: 0, currency: "LKR", provider: COUPON_PROVIDER, billing, status: "PAID", paidAt: new Date(), ...couponData },
        select: { id: true },
      });
      await tx.event.updateMany({ where: { id: event.id, plan: { in: plansBelow(plan) } }, data: { plan } });
      return row;
    });
    updateTag(eventTag(event.id));
    return ok({ url: `/dashboard/events/${event.id}/plan?order=${free.id}` });
  }

  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  const t = await getTranslations("plans");
  const payment = await db.payment.create({
    data: { userId, eventId: event.id, plan, amount, currency: "LKR", provider: PROVIDER, billing, ...couponData },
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
    await reportError("[payments.lk] checkout failed", error);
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
    await reportError("[payments.lk] reading the payment failed", error); // the webhook will still settle it
  }
  const now = await db.payment.findUniqueOrThrow({ where: { id: paymentId }, select: { status: true } });
  return ok({ status: now.status });
}
