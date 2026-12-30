// Coupons: codes a platform admin hands out (Admin → Coupons) that take money off a plan at checkout.
import { z } from "zod";

export const COUPON_KINDS = ["PERCENT", "FIXED"] as const;
export type CouponKind = (typeof COUPON_KINDS)[number];

/** Codes are kept and compared in capitals, without spaces: "wedding 10" is WEDDING10. */
export const normalizeCode = (code: unknown) => (typeof code === "string" ? code.replace(/\s+/g, "").toUpperCase() : "");

const whole = (max: number) => z.coerce.number("invalidNumber").int("invalidNumber").min(1, "invalidNumber").max(max, "invalidNumber");
const blankAsNull = (v: unknown) => (v === "" || v === undefined ? null : v);

/** What the admin fills in to make a coupon. */
export const couponSchema = z
  .object({
    code: z.preprocess(normalizeCode, z.string().regex(/^[A-Z0-9][A-Z0-9_-]{2,31}$/, "couponCodeFormat")),
    kind: z.enum(COUPON_KINDS),
    /** Percent off (1–100), or rupees off. */
    value: whole(10_000_000),
    /** How many paid uses it allows; blank = no limit. */
    maxUses: z.preprocess(blankAsNull, whole(1_000_000).nullable()),
    /** Last day it works (YYYY-MM-DD, Sri Lanka time); blank = no end. */
    expires: z.preprocess(blankAsNull, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "invalidDate").nullable()),
  })
  .superRefine((c, ctx) => {
    if (c.kind === "PERCENT" && c.value > 100) ctx.addIssue({ code: "custom", path: ["value"], message: "couponPercent" });
  });

/** The end of that day in Sri Lanka (UTC+5:30, no daylight saving), as the moment the coupon stops working. */
export const endOfDay = (ymd: string) => new Date(`${ymd}T23:59:59.999+05:30`);

/** Today's date in Sri Lanka (YYYY-MM-DD): the earliest last day a new coupon can have. */
export const todayInSriLanka = (now = new Date()) => new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);

type CouponState = { isActive: boolean; expiresAt: Date | null; maxUses: number | null };

/** Why a coupon can't be used right now, as an `errors.*` key; null when it can. `used` = payments made with it. */
export function couponProblem(coupon: CouponState | null, used: number, now = new Date()): string | null {
  if (!coupon || !coupon.isActive) return "couponUnknown"; // a switched-off code looks like one that never existed
  if (coupon.expiresAt && coupon.expiresAt < now) return "couponExpired";
  if (coupon.maxUses !== null && used >= coupon.maxUses) return "couponUsedUp";
  return null;
}

/**
 * What a coupon takes off `amount` (whole rupees): a percentage rounded down to the rupee, or a fixed sum, never
 * more than the amount itself. `total` is what is left to pay; 0 means the plan is free.
 */
export function applyCoupon(amount: number, coupon: { kind: CouponKind; value: number }): { discount: number; total: number } {
  const off = coupon.kind === "PERCENT" ? Math.floor((amount * Math.min(coupon.value, 100)) / 100) : coupon.value;
  const discount = Math.max(0, Math.min(amount, off));
  return { discount, total: amount - discount };
}
