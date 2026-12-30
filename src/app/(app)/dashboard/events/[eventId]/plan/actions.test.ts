import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en", getTranslations: async () => (key: string) => key }));
const requireEventAccess = vi.fn();
vi.mock("@/server/access", () => ({ requireEventAccess }));
vi.mock("@/server/guest", () => ({ eventTag: (id: string) => `event:${id}` }));
const applyLkPayment = vi.fn();
vi.mock("@/server/billing", () => ({ applyLkPayment }));
const createCheckout = vi.fn();
const retrievePayment = vi.fn();
vi.mock("@/server/paymentslk", () => ({
  PROVIDER: "paymentslk",
  paymentsLkConfig: () => ({ secretKey: "sk_test_1", webhookSecret: "whsec_1", mode: "test" }),
  createCheckout,
  retrievePayment,
}));
const tx = { payment: { create: vi.fn<(args: { data: object }) => Promise<{ id: string }>>(async () => ({ id: "free1" })) }, event: { updateMany: vi.fn() } };
const db = {
  household: { count: vi.fn(async () => 10) },
  payment: { findMany: vi.fn(), create: vi.fn<(args: { data: object }) => Promise<{ id: string }>>(async () => ({ id: "ord2" })), update: vi.fn() },
  user: { findUniqueOrThrow: vi.fn(async () => ({ email: "host@example.test" })) },
  $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
};
vi.mock("@/server/db", () => ({ db }));
const priceWithCoupon = vi.fn();
vi.mock("@/server/coupons", () => ({ priceWithCoupon }));

const { startCheckout, checkCoupon } = await import("./actions");
const input = { plan: "ESSENTIAL", name: "Amaya Perera", phone: "" };

beforeEach(() => {
  vi.clearAllMocks();
  requireEventAccess.mockResolvedValue({ event: { id: "e1", title: "Amaya & Dinuk", plan: "FREE" }, userId: "u1" });
  createCheckout.mockResolvedValue({ url: "https://pay.example.test/c/1", payment: { id: "pay_2" } });
});

describe("startCheckout: one payment at a time", () => {
  it("starts a checkout when no earlier one is open", async () => {
    db.payment.findMany.mockResolvedValue([]);
    await expect(startCheckout("e1", input)).resolves.toEqual({ ok: true, data: { url: "https://pay.example.test/c/1" } });
    expect(requireEventAccess).toHaveBeenCalledWith("e1", "OWNER");
    expect(db.payment.update).toHaveBeenCalledWith({ where: { id: "ord2" }, data: { providerRef: "pay_2" } });
  });

  it("applies an earlier checkout that went through instead of charging again", async () => {
    db.payment.findMany.mockResolvedValue([{ providerRef: "pay_1" }]);
    retrievePayment.mockResolvedValue({ id: "pay_1", status: "succeeded" });
    applyLkPayment.mockResolvedValue({ eventId: "e1" });
    await expect(startCheckout("e1", input)).resolves.toMatchObject({ ok: false, error: "alreadyPaid" });
    expect(applyLkPayment).toHaveBeenCalled();
    expect(createCheckout).not.toHaveBeenCalled();
    expect(db.payment.create).not.toHaveBeenCalled();
  });

  it("waits while an earlier payment is still processing", async () => {
    db.payment.findMany.mockResolvedValue([{ providerRef: "pay_1" }]);
    retrievePayment.mockResolvedValue({ id: "pay_1", status: "processing" });
    await expect(startCheckout("e1", input)).resolves.toMatchObject({ ok: false, error: "paymentInProgress" });
    expect(createCheckout).not.toHaveBeenCalled();
  });

  it("starts a new checkout when the earlier one was abandoned or can't be read", async () => {
    db.payment.findMany.mockResolvedValue([{ providerRef: "pay_1" }, { providerRef: "pay_0" }]);
    retrievePayment.mockResolvedValueOnce({ id: "pay_1", status: "requires_payment_method" }).mockRejectedValueOnce(new Error("timeout"));
    await expect(startCheckout("e1", input)).resolves.toMatchObject({ ok: true });
  });

  it("marks the payment failed and says so when payments.lk can't start a checkout", async () => {
    db.payment.findMany.mockResolvedValue([]);
    createCheckout.mockRejectedValue(new Error("502"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(startCheckout("e1", input)).resolves.toMatchObject({ ok: false, error: "paymentsError" });
    expect(db.payment.update).toHaveBeenCalledWith({ where: { id: "ord2" }, data: { status: "FAILED" } });
  });
});

describe("coupons at checkout", () => {
  beforeEach(() => db.payment.findMany.mockResolvedValue([]));

  it("charges the price less the coupon and records the coupon on the payment", async () => {
    priceWithCoupon.mockResolvedValue({ ok: true, coupon: { id: "c1", code: "WED10" }, discount: 490, total: 4410 });
    await expect(startCheckout("e1", { ...input, coupon: "wed10" })).resolves.toMatchObject({ ok: true });
    expect(priceWithCoupon).toHaveBeenCalledWith("wed10", 4900); // priced on the server, from the plan's own price
    expect(db.payment.create.mock.calls[0][0].data).toMatchObject({ amount: 4410, couponId: "c1", discount: 490, provider: "paymentslk" });
    expect(createCheckout.mock.calls[0][1]).toMatchObject({ amount: 4410 });
  });

  it("gives the plan without a card payment when the coupon covers it all", async () => {
    priceWithCoupon.mockResolvedValue({ ok: true, coupon: { id: "c2", code: "GIFT" }, discount: 4900, total: 0 });
    await expect(startCheckout("e1", { ...input, coupon: "GIFT" })).resolves.toEqual({ ok: true, data: { url: "/dashboard/events/e1/plan?order=free1" } });
    expect(tx.payment.create.mock.calls[0][0].data).toMatchObject({ amount: 0, status: "PAID", provider: "coupon", couponId: "c2", discount: 4900, plan: "ESSENTIAL" });
    expect(tx.event.updateMany).toHaveBeenCalledWith({ where: { id: "e1", plan: { in: ["FREE"] } }, data: { plan: "ESSENTIAL" } });
    expect(createCheckout).not.toHaveBeenCalled();
  });

  it("refuses a coupon that can't be used, and charges nothing", async () => {
    priceWithCoupon.mockResolvedValue({ ok: false, error: "couponExpired" });
    await expect(startCheckout("e1", { ...input, coupon: "OLD" })).resolves.toMatchObject({ ok: false, error: "couponExpired", fieldErrors: { coupon: "couponExpired" } });
    expect(db.payment.create).not.toHaveBeenCalled();
    expect(createCheckout).not.toHaveBeenCalled();
  });

  it("previews a coupon for the owner only, against the plan's price", async () => {
    priceWithCoupon.mockResolvedValue({ ok: true, coupon: { id: "c1", code: "WED10" }, discount: 1250, total: 11250 });
    await expect(checkCoupon("e1", "SIGNATURE", "wed10")).resolves.toEqual({ ok: true, data: { code: "WED10", discount: 1250, total: 11250 } });
    expect(requireEventAccess).toHaveBeenCalledWith("e1", "OWNER");
    expect(priceWithCoupon).toHaveBeenCalledWith("wed10", 12500);
    await expect(checkCoupon("e1", "SIGNATURE", "  ")).resolves.toMatchObject({ ok: false, error: "required" });
    await expect(checkCoupon("e1", "PLATINUM", "wed10")).resolves.toMatchObject({ ok: false, error: "invalid" });
  });
});
