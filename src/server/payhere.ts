import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { appUrl } from "@/lib/app-url";
import { flag, prototypeMode } from "@/lib/flags";
import type { Billing } from "@/lib/plans";

// PayHere hosted checkout (Checkout API, documented at https://support.payhere.lk). The host's browser posts a
// signed form to PayHere; PayHere then calls /api/payhere/notify server to server with a signed result. Only that
// notification marks a payment PAID: the browser coming back proves nothing.

const md5 = (text: string) => createHash("md5").update(text).digest("hex").toUpperCase();

/** Merchant credentials from the environment, or null when checkout is not set up. */
export function payhereConfig() {
  const merchantId = process.env.PAYHERE_MERCHANT_ID;
  const secret = process.env.PAYHERE_MERCHANT_SECRET;
  if (!merchantId || !secret) return null;
  return { merchantId, secret, sandbox: flag(process.env.PAYHERE_SANDBOX) };
}

/**
 * Whether publishing needs a paid plan. Off in prototype mode and until PayHere is configured: with no way to
 * pay, a gate would stop every host from publishing.
 */
export const paymentsEnabled = () => !prototypeMode() && payhereConfig() !== null;

/** PayHere wants amounts as "12500.00". */
export const payhereAmount = (amount: number | string) => Number(amount).toFixed(2);

/** The `hash` field of a checkout request. */
export const checkoutHash = (merchantId: string, secret: string, orderId: string, amount: string, currency: string) =>
  md5(merchantId + orderId + amount + currency + md5(secret));

export type PayhereNotification = {
  merchant_id: string;
  order_id: string;
  payment_id: string;
  payhere_amount: string;
  payhere_currency: string;
  status_code: string;
  md5sig: string;
};

/** Is this notification really from PayHere, for this merchant? */
export function verifyNotification(n: PayhereNotification, merchantId: string, secret: string): boolean {
  if (n.merchant_id !== merchantId) return false;
  const expected = Buffer.from(md5(n.merchant_id + n.order_id + n.payhere_amount + n.payhere_currency + n.status_code + md5(secret)));
  const given = Buffer.from(n.md5sig.toUpperCase());
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Where the browser posts, and every field of the checkout form for one payment. */
export function checkoutRequest(
  config: NonNullable<ReturnType<typeof payhereConfig>>,
  order: { id: string; amount: number; currency: string; item: string; eventId: string; email: string; billing: Billing },
) {
  const amount = payhereAmount(order.amount);
  const [first, ...rest] = order.billing.name.split(/\s+/);
  const back = `${appUrl()}/dashboard/events/${order.eventId}/plan`;
  return {
    action: `https://${config.sandbox ? "sandbox" : "www"}.payhere.lk/pay/checkout`,
    fields: {
      merchant_id: config.merchantId,
      return_url: `${back}?order=${order.id}`,
      cancel_url: `${back}?cancelled=1`,
      notify_url: `${appUrl()}/api/payhere/notify`,
      order_id: order.id,
      items: order.item,
      currency: order.currency,
      amount,
      first_name: first,
      last_name: rest.join(" ") || first,
      email: order.email,
      phone: order.billing.phone,
      address: order.billing.address,
      city: order.billing.city,
      country: order.billing.country,
      hash: checkoutHash(config.merchantId, config.secret, order.id, amount, order.currency),
    },
  };
}
