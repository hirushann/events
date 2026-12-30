import { hasFeature, type Plan, type PlanInfo } from "@/lib/plans";
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { appUrl } from "@/lib/app-url";

// payments.lk (Payable) hosted checkout, documented at https://payments.lk/developers. Our server creates a checkout
// and sends the host's browser to its url; the host pays on Payable's page (3D Secure, we never see the card).
// The payment becomes PAID only from a signed webhook (/api/payments-lk/webhook) or from reading the payment back
// with our secret key: the browser coming back to successUrl proves nothing.

const API = "https://api.payments.lk";
/** Payment.provider for payments made here. */
export const PROVIDER = "paymentslk";

/** Keys from the environment, or null when checkout is not set up. sk_test_ keys use Payable's sandbox. */
export function paymentsLkConfig() {
  const secretKey = process.env.PAYMENTS_LK_SECRET_KEY?.trim();
  const webhookSecret = process.env.PAYMENTS_LK_WEBHOOK_SECRET?.trim();
  if (!secretKey || !webhookSecret) return null;
  return { secretKey, webhookSecret, mode: secretKey.startsWith("sk_live_") ? ("live" as const) : ("test" as const) };
}
export type PaymentsLkConfig = NonNullable<ReturnType<typeof paymentsLkConfig>>;

/**
 * Whether publishing needs a paid plan: exactly when payments.lk is configured (with no way to pay, a gate would
 * stop every host from publishing). Independent of prototype mode.
 */
export const paymentsEnabled = () => paymentsLkConfig() !== null;
/**
 * PNG/PDF downloads come with a plan that includes them. Free events design and preview only while payments are on.
 * `info`: the live plans, from `planInfo()`.
 */
export const downloadsLocked = (plan: Plan, info: PlanInfo) => (paymentsEnabled() && plan === "FREE") || !hasFeature(plan, "downloads", info);

/** Rupees (as stored in Payment.amount) to the API's integer cents: Rs. 12,500 is 1250000. */
export const toCents = (amount: number | string) => Math.round(Number(amount) * 100);

/** The parts of a payment we read. The API sends more. */
export type LkPayment = {
  id: string;
  mode: "test" | "live";
  status: string; // requires_payment_method, processing, requires_capture, succeeded, failed, canceled, partially_refunded, refunded, disputed
  amountCents: number;
  currency: string;
  reference: string | null;
};
export type LkCheckout = { id: string; url: string; payment: LkPayment };
/** A webhook delivery. data is a payment for payment.* events, { id, paymentId } for checkout.expired. */
export type LkEvent = { id: string; type: string; mode: "test" | "live"; data: Record<string, unknown> };

/** An error answer from the API: code and reason to match on, message to log. */
export class PaymentsLkError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly reason: string | null,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(config: PaymentsLkConfig, method: "GET" | "POST", path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.secretKey}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const text = (key: string) => (typeof json?.[key] === "string" ? (json[key] as string) : null);
    throw new PaymentsLkError(res.status, text("code") ?? "HTTP_" + res.status, text("reason"), text("message") ?? res.statusText);
  }
  return json as T;
}

/** What the plan page sends to checkout. reference is our Payment id, so the webhook can find it. */
export type CheckoutOrder = {
  reference: string;
  amount: number; // rupees
  description: string;
  eventId: string;
  locale: string;
  customer: { name: string; email: string; phone: string };
};

/** The body of POST /v1/checkouts for one order. Exported for tests. */
export function checkoutBody(order: CheckoutOrder) {
  const back = `${appUrl()}/dashboard/events/${order.eventId}/plan`;
  const description = order.description.length > 120 ? order.description.slice(0, 119) + "…" : order.description;
  const name = order.customer.name.slice(0, 80);
  // The API takes 0771234567 or +94771234567; our form also allows spaces and brackets. Left out when unusable.
  const phone = order.customer.phone.replace(/[^\d+]/g, "");
  return {
    amountCents: toCents(order.amount),
    currency: "LKR",
    description,
    reference: order.reference,
    locale: ["en", "si", "ta"].includes(order.locale) ? order.locale : "en",
    // Name and email let Payable skip its details form ("Go straight to the card page" in its dashboard).
    customer: {
      name: name.length >= 2 ? name : order.customer.email,
      email: order.customer.email,
      ...(/^\+?\d{9,15}$/.test(phone) ? { phone } : {}),
    },
    successUrl: `${back}?order=${order.reference}`,
    cancelUrl: `${back}?cancelled=1`,
  };
}

/** Creates the hosted checkout. A retry with the same Payment id gets the same checkout back (idempotency key). */
export const createCheckout = (config: PaymentsLkConfig, order: CheckoutOrder) =>
  call<LkCheckout>(config, "POST", "/v1/checkouts", checkoutBody(order), `plan-${order.reference}`);

/** Reads a payment back, to confirm it when the host returns before the webhook has arrived. */
export const retrievePayment = (config: PaymentsLkConfig, paymentId: string) =>
  call<LkPayment>(config, "GET", `/v1/payments/${encodeURIComponent(paymentId)}`);

const TOLERANCE_SECONDS = 300;

/**
 * Checks a webhook's Payments-Signature header (`t=<unix seconds>,v1=<hex>`, with a second v1 while a rotated
 * secret is kept): v1 is HMAC-SHA256 of `${t}.${rawBody}` under the endpoint's signing secret. Refuses a delivery
 * signed more than 5 minutes from now. Returns the parsed event, or null when it is not genuine.
 */
export function verifyWebhook(rawBody: string, header: string | null, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): LkEvent | null {
  if (!header) return null;
  let t: string | null = null;
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const [key, value] = part.trim().split("=", 2);
    if (key === "t") t = value ?? null;
    else if (key === "v1" && value) signatures.push(value);
  }
  if (!t || !/^\d+$/.test(t) || Math.abs(nowSeconds - Number(t)) > TOLERANCE_SECONDS || !signatures.length) return null;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex"));
  const genuine = signatures.some((given) => {
    const buf = Buffer.from(given.toLowerCase());
    return buf.length === expected.length && timingSafeEqual(buf, expected);
  });
  if (!genuine) return null;
  try {
    const event = JSON.parse(rawBody) as LkEvent;
    return event && typeof event.type === "string" && event.data && typeof event.data === "object" ? event : null;
  } catch {
    return null;
  }
}
