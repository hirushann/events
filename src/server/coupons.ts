import "server-only";
import { applyCoupon, couponProblem, normalizeCode } from "@/lib/coupons";
import { db } from "./db";

/**
 * Looks a code up and prices `amount` with it: the coupon and what is left to pay, or why it can't be used (an
 * `errors.*` key). A use is a PAID payment, so a checkout that is opened and abandoned does not spend the coupon.
 */
export async function priceWithCoupon(code: unknown, amount: number) {
  const coupon = await db.coupon.findUnique({ where: { code: normalizeCode(code) }, select: { id: true, code: true, kind: true, value: true, maxUses: true, expiresAt: true, isActive: true } });
  const used = coupon ? await db.payment.count({ where: { couponId: coupon.id, status: "PAID" } }) : 0;
  const problem = couponProblem(coupon, used);
  if (problem || !coupon) return { ok: false as const, error: problem ?? "couponUnknown" };
  return { ok: true as const, coupon: { id: coupon.id, code: coupon.code }, ...applyCoupon(amount, coupon) };
}
