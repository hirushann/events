import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { checkoutBody, createCheckout, paymentsEnabled, paymentsLkConfig, PaymentsLkError, toCents, verifyWebhook } = await import("./paymentslk");

const SECRET = "whsec_test";
const NOW = 1_800_000_000;
const body = JSON.stringify({ id: "evt_1", object: "event", type: "payment.succeeded", mode: "test", data: { id: "pay_1", reference: "ord1" } });
const sign = (t: number, text = body, secret = SECRET) => createHmac("sha256", secret).update(`${t}.${text}`).digest("hex");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("payments.lk webhook signatures", () => {
  it("accepts a delivery signed with the endpoint's secret and returns the event", () => {
    expect(verifyWebhook(body, `t=${NOW},v1=${sign(NOW)}`, SECRET, NOW)).toMatchObject({ id: "evt_1", type: "payment.succeeded" });
  });

  it("accepts either signature while a rotated secret is kept", () => {
    expect(verifyWebhook(body, `t=${NOW},v1=${sign(NOW, body, "whsec_old")},v1=${sign(NOW)}`, SECRET, NOW)).not.toBeNull();
  });

  it("refuses a changed body, another secret, a missing header and a delivery over five minutes old", () => {
    expect(verifyWebhook(body.replace("ord1", "ord2"), `t=${NOW},v1=${sign(NOW)}`, SECRET, NOW)).toBeNull();
    expect(verifyWebhook(body, `t=${NOW},v1=${sign(NOW, body, "whsec_other")}`, SECRET, NOW)).toBeNull();
    expect(verifyWebhook(body, null, SECRET, NOW)).toBeNull();
    expect(verifyWebhook(body, `t=${NOW}`, SECRET, NOW)).toBeNull();
    expect(verifyWebhook(body, `t=${NOW - 301},v1=${sign(NOW - 301)}`, SECRET, NOW)).toBeNull();
    expect(verifyWebhook(body, `t=${NOW - 300},v1=${sign(NOW - 300)}`, SECRET, NOW)).not.toBeNull();
  });
});

describe("payments.lk checkout", () => {
  const order = {
    reference: "ord1",
    amount: 12500,
    description: "Nimali & Kasun: signature plan",
    eventId: "ev1",
    locale: "si",
    customer: { name: "Nimali Perera", email: "nimali@example.lk", phone: "077 123 4567" },
  };

  it("prices in cents and returns the host to the plan page", () => {
    vi.stubEnv("APP_URL", "https://site.test");
    expect(toCents("4900.00")).toBe(490000);
    expect(checkoutBody(order)).toEqual({
      amountCents: 1250000,
      currency: "LKR",
      description: "Nimali & Kasun: signature plan",
      reference: "ord1",
      locale: "si",
      customer: { name: "Nimali Perera", email: "nimali@example.lk", phone: "0771234567" },
      successUrl: "https://site.test/dashboard/events/ev1/plan?order=ord1",
      cancelUrl: "https://site.test/dashboard/events/ev1/plan?cancelled=1",
    });
  });

  it("keeps the description within 120 characters and leaves out a phone the API would refuse", () => {
    const body = checkoutBody({ ...order, description: "x".repeat(200), locale: "fr", customer: { ...order.customer, phone: "12" } });
    expect(body.description).toHaveLength(120);
    expect(body.locale).toBe("en");
    expect(body.customer).not.toHaveProperty("phone");
  });

  it("sends the secret key and an idempotency key made from the Payment id, and surfaces API errors", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "chk_1", url: "https://payments.lk/checkout/chk_1", payment: { id: "pay_1" } }), { status: 201 }));
    vi.stubGlobal("fetch", fetch);
    const config = { secretKey: "sk_test_abc", webhookSecret: SECRET, mode: "test" as const };
    await expect(createCheckout(config, order)).resolves.toMatchObject({ url: "https://payments.lk/checkout/chk_1" });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.payments.lk/v1/checkouts");
    expect(init.headers).toMatchObject({ Authorization: "Bearer sk_test_abc", "Idempotency-Key": "plan-ord1" });

    fetch.mockResolvedValueOnce(new Response(JSON.stringify({ code: "CONFLICT", reason: "merchant_not_live", message: "Not live" }), { status: 409 }));
    await expect(createCheckout(config, order)).rejects.toBeInstanceOf(PaymentsLkError);
  });
});

describe("paymentsEnabled", () => {
  it("is on exactly when both keys are set, in prototype mode too, and reads the mode from the key", () => {
    vi.stubEnv("PROTOTYPE_MODE", "true");
    vi.stubEnv("PAYMENTS_LK_SECRET_KEY", "");
    vi.stubEnv("PAYMENTS_LK_WEBHOOK_SECRET", SECRET);
    expect(paymentsEnabled()).toBe(false);
    vi.stubEnv("PAYMENTS_LK_SECRET_KEY", "sk_test_abc");
    expect(paymentsEnabled()).toBe(true);
    expect(paymentsLkConfig()?.mode).toBe("test");
    vi.stubEnv("PAYMENTS_LK_SECRET_KEY", "sk_live_abc");
    expect(paymentsLkConfig()?.mode).toBe("live");
    vi.stubEnv("PAYMENTS_LK_WEBHOOK_SECRET", "");
    expect(paymentsEnabled()).toBe(false);
  });
});
