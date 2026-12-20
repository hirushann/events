import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const tx = { payment: { updateMany: vi.fn() }, event: { updateMany: vi.fn() } };
const db = {
  payment: { findFirst: vi.fn(), updateMany: vi.fn() },
  $transaction: vi.fn(async (run: (t: typeof tx) => unknown) => run(tx)),
};
vi.mock("./db", () => ({ db }));
const { applyLkPayment, expireLkPayment } = await import("./billing");

const payment = { id: "ord1", provider: "paymentslk", providerRef: "pay_1", eventId: "ev1", plan: "SIGNATURE", amount: { toString: () => "12500" }, currency: "LKR" };
const lk = (over: Record<string, unknown> = {}) => ({
  id: "pay_1", mode: "test" as const, status: "succeeded", amountCents: 1250000, currency: "LKR", reference: "ord1", ...over,
});

describe("applyLkPayment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.payment.findFirst.mockResolvedValue(payment);
  });

  it("marks the payment paid and gives the event its plan", async () => {
    tx.payment.updateMany.mockResolvedValueOnce({ count: 1 });
    tx.event.updateMany.mockResolvedValueOnce({ count: 1 });
    expect(await applyLkPayment(lk(), "test")).toEqual({ eventId: "ev1" });
    expect(db.payment.findFirst).toHaveBeenCalledWith({ where: { id: "ord1", provider: "paymentslk" } });
    expect(tx.payment.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: "ord1", status: { in: ["PENDING", "FAILED"] } },
      data: { status: "PAID", providerRef: "pay_1" },
    });
    expect(tx.event.updateMany).toHaveBeenCalledWith({ where: { id: "ev1", plan: { in: ["FREE", "ESSENTIAL"] } }, data: { plan: "SIGNATURE" } });
  });

  it("never moves an event down: a smaller plan paid later is recorded but leaves the plan alone", async () => {
    tx.payment.updateMany.mockResolvedValueOnce({ count: 1 });
    tx.event.updateMany.mockResolvedValueOnce({ count: 0 }); // already on SIGNATURE or HERITAGE
    expect(await applyLkPayment(lk(), "test")).toBeNull();
  });

  it("does nothing the second time the same payment arrives", async () => {
    tx.payment.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await applyLkPayment(lk(), "test")).toBeNull();
    expect(tx.event.updateMany).not.toHaveBeenCalled();
  });

  it("ignores another amount, currency, payment id or mode, and an unknown order", async () => {
    expect(await applyLkPayment(lk({ amountCents: 1000 }), "test")).toBeNull();
    expect(await applyLkPayment(lk({ currency: "USD" }), "test")).toBeNull();
    expect(await applyLkPayment(lk({ id: "pay_other" }), "test")).toBeNull();
    expect(await applyLkPayment(lk(), "live")).toBeNull();
    expect(await applyLkPayment(lk({ reference: null }), "test")).toBeNull();
    db.payment.findFirst.mockResolvedValueOnce(null);
    expect(await applyLkPayment(lk(), "test")).toBeNull();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("records a failed payment without touching the event, and a refund without taking the plan away", async () => {
    await applyLkPayment(lk({ status: "failed" }), "test");
    expect(db.payment.updateMany).toHaveBeenCalledWith({ where: { id: "ord1", status: "PENDING" }, data: { status: "FAILED" } });
    await applyLkPayment(lk({ status: "refunded" }), "test");
    expect(db.payment.updateMany).toHaveBeenLastCalledWith({ where: { id: "ord1", status: "PAID" }, data: { status: "REFUNDED" } });
    expect(tx.event.updateMany).not.toHaveBeenCalled();
  });

  it("leaves a payment still in progress alone", async () => {
    expect(await applyLkPayment(lk({ status: "processing" }), "test")).toBeNull();
    expect(db.payment.updateMany).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("expireLkPayment", () => {
  it("fails a still-pending payment whose checkout expired", async () => {
    await expireLkPayment("pay_1");
    expect(db.payment.updateMany).toHaveBeenCalledWith({ where: { provider: "paymentslk", providerRef: "pay_1", status: "PENDING" }, data: { status: "FAILED" } });
  });
});
