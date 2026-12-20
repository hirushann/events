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
const db = {
  household: { count: vi.fn(async () => 10) },
  payment: { findMany: vi.fn(), create: vi.fn(async () => ({ id: "ord2" })), update: vi.fn() },
  user: { findUniqueOrThrow: vi.fn(async () => ({ email: "host@example.test" })) },
};
vi.mock("@/server/db", () => ({ db }));

const { startCheckout } = await import("./actions");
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
