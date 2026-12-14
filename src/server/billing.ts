import "server-only";
import { isPaidPlan } from "@/lib/plans";
import { db } from "./db";
import { payhereAmount, type PayhereNotification } from "./payhere";

/**
 * Applies a verified PayHere notification to its Payment (order_id is the Payment id). Returns the event whose
 * plan changed, so the caller can expire its cached guest page, or null when nothing changed.
 * status_code: 2 success, 0 pending, -1 cancelled, -2 failed, -3 charged back.
 */
export async function applyPayhereNotification(n: PayhereNotification): Promise<{ eventId: string } | null> {
  const payment = await db.payment.findFirst({ where: { id: n.order_id, provider: "payhere" } });
  if (!payment) return null;
  // A signed notification for a different amount or currency is not this order: never grant a plan on it.
  if (payhereAmount(payment.amount.toString()) !== n.payhere_amount || payment.currency !== n.payhere_currency) return null;

  if (n.status_code === "2") {
    return db.$transaction(async (tx) => {
      // Only a PENDING payment can become PAID, so a repeated notification grants nothing twice.
      const { count } = await tx.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: { status: "PAID", paidAt: new Date(), providerRef: n.payment_id },
      });
      if (!count || !payment.eventId || !isPaidPlan(payment.plan)) return null;
      await tx.event.update({ where: { id: payment.eventId }, data: { plan: payment.plan } });
      return { eventId: payment.eventId };
    });
  }
  if (n.status_code === "-1" || n.status_code === "-2") {
    await db.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED" } });
  } else if (n.status_code === "-3") {
    // Charged back: record it. The plan is left for a person to decide; nothing is taken away automatically.
    await db.payment.updateMany({ where: { id: payment.id, status: "PAID" }, data: { status: "REFUNDED" } });
  }
  return null;
}
