import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const requirePlatformAdmin = vi.fn();
vi.mock("./admin", () => ({ requirePlatformAdmin, isAdminEmail: () => false }));
const model = () => ({ count: vi.fn(async () => 0), findMany: vi.fn(async () => []), groupBy: vi.fn(async () => []), aggregate: vi.fn(async () => ({ _sum: { amount: null }, _count: 0 })) });
const db = { user: model(), event: model(), household: model(), payment: model(), message: model(), template: model(), coupon: model(), errorLog: model() };
vi.mock("./db", () => ({ db }));

const data = await import("./admin-data");
const page = { q: "", skip: 0, take: 50, status: null };

beforeEach(() => vi.clearAllMocks());

describe("admin data", () => {
  it("is platform-admin only: nothing is read for anyone else", async () => {
    requirePlatformAdmin.mockRejectedValue(new Error("NEXT_NOT_FOUND"));
    for (const read of [data.adminTotals(), data.adminUsers(page), data.adminEvents(page), data.adminPayments(page), data.adminTemplates(), data.adminCoupons(), data.adminErrors(page), data.adminRecentErrors()]) await expect(read).rejects.toThrow("NEXT_NOT_FOUND");
    for (const m of Object.values(db)) for (const fn of Object.values(m)) expect(fn).not.toHaveBeenCalled();
  });

  it("leaves deleted accounts and events out, and searches by email or name", async () => {
    requirePlatformAdmin.mockResolvedValue("admin");
    await data.adminUsers({ ...page, q: "perera" });
    expect(db.user.findMany.mock.calls[0]).toMatchObject([{ where: { deletedAt: null, OR: [{ email: { contains: "perera" } }, { name: { contains: "perera" } }] }, skip: 0, take: 50 }]);
    await data.adminEvents({ ...page, status: "PUBLISHED" });
    expect(db.event.findMany.mock.calls[0]).toMatchObject([{ where: { deletedAt: null, status: "PUBLISHED" } }]);
  });

  it("adds up paid rupees only", async () => {
    requirePlatformAdmin.mockResolvedValue("admin");
    db.payment.aggregate.mockResolvedValue({ _sum: { amount: "17400.00" as never }, _count: 2 });
    const totals = await data.adminTotals();
    for (const call of db.payment.aggregate.mock.calls) expect(call).toMatchObject([{ where: { status: "PAID", currency: "LKR" } }]);
    expect(totals).toMatchObject({ revenue: 17400, paid: 2 });
  });

  it("searches the error log by message, address or place, newest first", async () => {
    requirePlatformAdmin.mockResolvedValue("admin");
    await data.adminErrors({ ...page, q: "closed", status: "ACTION" });
    expect(db.errorLog.findMany.mock.calls[0]).toMatchObject([{ where: { source: "ACTION", OR: [{ message: { contains: "closed" } }, { path: { contains: "closed" } }, { place: { contains: "closed" } }] }, orderBy: { lastSeenAt: "desc" } }]);
  });
});
