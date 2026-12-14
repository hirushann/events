import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const tx = { payment: { updateMany: vi.fn() }, event: { update: vi.fn() } };
const db = {
  payment: { findFirst: vi.fn(), updateMany: vi.fn() },
  $transaction: vi.fn(async (run: (t: typeof tx) => unknown) => run(tx)),
};
vi.mock("./db", () => ({ db }));
const { applyPayhereNotification } = await import("./billing");

const payment = { id: "ord1", provider: "payhere", eventId: "ev1", plan: "SIGNATURE", amount: { toString: () => "12500" }, currency: "LKR" };
const note = (over: Record<string, string> = {}) => ({
  merchant_id: "m", order_id: "ord1", payment_id: "ph-77", payhere_amount: "12500.00", payhere_currency: "LKR", status_code: "2", md5sig: "x", ...over,
});

describe("applyPayhereNotification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.payment.findFirst.mockResolvedValue(payment);
  });

  it("marks the payment paid and gives the event its plan", async () => {
    tx.payment.updateMany.mockResolvedValueOnce({ count: 1 });
    expect(await applyPayhereNotification(note())).toEqual({ eventId: "ev1" });
    expect(tx.payment.updateMany.mock.calls[0][0]).toMatchObject({ where: { id: "ord1", status: "PENDING" }, data: { status: "PAID", providerRef: "ph-77" } });
    expect(tx.event.update).toHaveBeenCalledWith({ where: { id: "ev1" }, data: { plan: "SIGNATURE" } });
  });

  it("does nothing the second time the same notification arrives", async () => {
    tx.payment.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await applyPayhereNotification(note())).toBeNull();
    expect(tx.event.update).not.toHaveBeenCalled();
  });

  it("ignores a notification for another amount or currency, or an unknown order", async () => {
    expect(await applyPayhereNotification(note({ payhere_amount: "10.00" }))).toBeNull();
    expect(await applyPayhereNotification(note({ payhere_currency: "USD" }))).toBeNull();
    db.payment.findFirst.mockResolvedValueOnce(null);
    expect(await applyPayhereNotification(note())).toBeNull();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("records a failed or cancelled payment without touching the event", async () => {
    await applyPayhereNotification(note({ status_code: "-2" }));
    expect(db.payment.updateMany).toHaveBeenCalledWith({ where: { id: "ord1", status: "PENDING" }, data: { status: "FAILED" } });
    expect(tx.event.update).not.toHaveBeenCalled();
  });
});
