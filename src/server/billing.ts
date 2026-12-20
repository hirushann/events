import "server-only";
import { isPaidPlan, plansBelow } from "@/lib/plans";
import { db } from "./db";
import { PROVIDER, toCents, type LkPayment } from "./paymentslk";

/**
 * Applies a payments.lk payment (from a verified webhook, or read back with our secret key) to its Payment, whose
 * id is the payment's reference. Returns the event whose plan changed, so the caller can expire its cached guest
 * page, or null when nothing changed. Safe to run any number of times, in any order.
 */
export async function applyLkPayment(p: LkPayment, mode: "test" | "live"): Promise<{ eventId: string } | null> {
  if (!p.reference || p.mode !== mode) return null;
  const payment = await db.payment.findFirst({ where: { id: p.reference, provider: PROVIDER } });
  if (!payment) return null;
  // Signed, but not this order: another payments.lk payment, amount or currency. Never grant a plan on it.
  if (payment.providerRef && payment.providerRef !== p.id) return null;
  if (p.currency !== payment.currency || p.amountCents !== toCents(payment.amount.toString())) return null;

  if (p.status === "succeeded") {
    return db.$transaction(async (tx) => {
      // PENDING or FAILED (a declined card the host then retried on the same checkout) can become PAID, once.
      const { count } = await tx.payment.updateMany({
        where: { id: payment.id, status: { in: ["PENDING", "FAILED"] } },
        data: { status: "PAID", paidAt: new Date(), providerRef: p.id },
      });
      if (!count || !payment.eventId || !isPaidPlan(payment.plan)) return null;
      // Only ever upward: a second, smaller payment settling later must not take a bigger plan away.
      const { count: raised } = await tx.event.updateMany({
        where: { id: payment.eventId, plan: { in: plansBelow(payment.plan) } },
        data: { plan: payment.plan },
      });
      return raised ? { eventId: payment.eventId } : null;
    });
  }
  if (p.status === "failed" || p.status === "canceled") {
    await db.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED" } });
  } else if (p.status === "refunded") {
    // Refunded in full in Payable's dashboard (refund.succeeded carries the payment as it stands after the refund):
    // record it, so the receipt stops showing as paid. The plan is left for a person to decide.
    await db.payment.updateMany({ where: { id: payment.id, status: "PAID" }, data: { status: "REFUNDED" } });
  }
  return null;
}

/** checkout.expired: nobody paid before the checkout closed. */
export async function expireLkPayment(paymentId: string) {
  await db.payment.updateMany({ where: { provider: PROVIDER, providerRef: paymentId, status: "PENDING" }, data: { status: "FAILED" } });
}
