import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { checkoutHash, checkoutRequest, payhereAmount, verifyNotification } = await import("./payhere");

const md5 = (s: string) => createHash("md5").update(s).digest("hex").toUpperCase();
const MERCHANT = "1211149";
const SECRET = "test-secret";

describe("PayHere signing", () => {
  it("formats amounts with two decimals", () => {
    expect(payhereAmount(12500)).toBe("12500.00");
    expect(payhereAmount("4900.5")).toBe("4900.50");
  });

  it("builds the checkout hash PayHere documents: md5(merchant + order + amount + currency + md5(secret))", () => {
    expect(checkoutHash(MERCHANT, SECRET, "ord1", "12500.00", "LKR")).toBe(md5(`${MERCHANT}ord112500.00LKR${md5(SECRET)}`));
  });

  const notification = (over: Record<string, string> = {}) => {
    const n = { merchant_id: MERCHANT, order_id: "ord1", payment_id: "320025", payhere_amount: "12500.00", payhere_currency: "LKR", status_code: "2", ...over };
    return { ...n, md5sig: md5(n.merchant_id + n.order_id + n.payhere_amount + n.payhere_currency + n.status_code + md5(SECRET)) };
  };

  it("accepts a correctly signed notification", () => {
    expect(verifyNotification(notification(), MERCHANT, SECRET)).toBe(true);
  });

  it("rejects a changed amount, a changed status, another merchant and a wrong secret", () => {
    expect(verifyNotification({ ...notification(), payhere_amount: "1.00" }, MERCHANT, SECRET)).toBe(false);
    expect(verifyNotification({ ...notification({ status_code: "-2" }), status_code: "2" }, MERCHANT, SECRET)).toBe(false);
    expect(verifyNotification(notification({ merchant_id: "999" }), MERCHANT, SECRET)).toBe(false);
    expect(verifyNotification(notification(), MERCHANT, "other-secret")).toBe(false);
  });

  it("sends the browser to the sandbox or live checkout with callback URLs on this site", () => {
    vi.stubEnv("APP_URL", "https://site.test");
    const order = { id: "ord1", amount: 12500, currency: "LKR", item: "Signature plan", eventId: "ev1", email: "a@b.lk", billing: { name: "Nimal Perera Silva", phone: "0771234567", address: "1 Galle Rd", city: "Colombo", country: "Sri Lanka" } };
    const live = checkoutRequest({ merchantId: MERCHANT, secret: SECRET, sandbox: false }, order);
    expect(live.action).toBe("https://www.payhere.lk/pay/checkout");
    expect(live.fields).toMatchObject({ amount: "12500.00", first_name: "Nimal", last_name: "Perera Silva", notify_url: "https://site.test/api/payhere/notify", return_url: "https://site.test/dashboard/events/ev1/plan?order=ord1" });
    expect(checkoutRequest({ merchantId: MERCHANT, secret: SECRET, sandbox: true }, order).action).toBe("https://sandbox.payhere.lk/pay/checkout");
    vi.unstubAllEnvs();
  });
});
