import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ refresh: vi.fn(), updateTag }));
vi.mock("@/server/guest", () => ({ eventTag: (id: string) => `event:${id}` }));
const requirePlatformAdmin = vi.fn();
vi.mock("@/server/admin", () => ({ requirePlatformAdmin, isAdminEmail: (email: string) => email === "boss@example.com" }));
const saveChannel = vi.fn(async (_k: string, _c: object, s: Record<string, string>) => ({ verifyToken: "existing", ...s }));
vi.mock("@/server/channels", async (orig) => ({ ...(await orig<typeof import("@/server/channels")>()), saveChannel, whatsappAccount: vi.fn() }));
vi.mock("@/server/sms", () => ({ smsProvider: vi.fn() }));
vi.mock("@/server/whatsapp", () => ({ checkConnection: vi.fn() }));
const tx = { payment: { updateMany: vi.fn(), findUniqueOrThrow: vi.fn() }, event: { update: vi.fn() } };
const db = {
  $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  event: { findFirst: vi.fn(), update: vi.fn() },
  user: { findFirst: vi.fn(), update: vi.fn() },
  setting: { upsert: vi.fn() },
  template: { updateMany: vi.fn() },
  coupon: { findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  errorLog: { deleteMany: vi.fn() },
};
vi.mock("@/server/db", () => ({ db }));

const actions = await import("./actions");

beforeEach(() => {
  vi.clearAllMocks();
  requirePlatformAdmin.mockResolvedValue("admin");
});

describe("admin", () => {
  it("is platform-admin only", async () => {
    requirePlatformAdmin.mockRejectedValueOnce(new Error("NEXT_NOT_FOUND"));
    await expect(actions.decideTopUp("p1", true)).rejects.toThrow("NEXT_NOT_FOUND");
    requirePlatformAdmin.mockRejectedValue(new Error("NEXT_NOT_FOUND"));
    await expect(actions.setEventPlan("e1", "HERITAGE")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(actions.setUserDisabled("u1", true)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(db.event.update).not.toHaveBeenCalled();
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("moves an event to any plan, up or down, and refreshes its guest page", async () => {
    db.event.findFirst.mockResolvedValue({ plan: "SIGNATURE", _count: { households: 120 } });
    await expect(actions.setEventPlan("e1", "HERITAGE")).resolves.toMatchObject({ ok: true });
    await expect(actions.setEventPlan("e1", "FREE")).resolves.toMatchObject({ ok: true });
    expect(db.event.findFirst.mock.calls[0][0]).toMatchObject({ where: { id: "e1", deletedAt: null } });
    expect(db.event.update.mock.calls.map((c) => c[0].data.plan)).toEqual(["HERITAGE", "FREE"]);
    expect(updateTag).toHaveBeenCalledWith("event:e1");
  });

  it("refuses a plan too small for the event's households, an unknown plan and a missing event", async () => {
    db.event.findFirst.mockResolvedValueOnce({ plan: "SIGNATURE", _count: { households: 120 } });
    await expect(actions.setEventPlan("e1", "ESSENTIAL")).resolves.toMatchObject({ ok: false, error: "planTooSmall" });
    await expect(actions.setEventPlan("e1", "PLATINUM")).resolves.toMatchObject({ ok: false, error: "invalid" });
    db.event.findFirst.mockResolvedValueOnce(null);
    await expect(actions.setEventPlan("gone", "HERITAGE")).resolves.toMatchObject({ ok: false, error: "notFound" });
    expect(db.event.update).not.toHaveBeenCalled();
  });

  it("disables an account and enables it again, but never an admin's", async () => {
    db.user.findFirst.mockResolvedValue({ email: "host@example.com" });
    await expect(actions.setUserDisabled("u1", true)).resolves.toMatchObject({ ok: true });
    expect(db.user.findFirst.mock.calls[0][0]).toMatchObject({ where: { id: "u1", deletedAt: null } });
    expect(db.user.update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" }, data: { disabledAt: expect.any(Date) } });
    await expect(actions.setUserDisabled("u1", false)).resolves.toMatchObject({ ok: true });
    expect(db.user.update.mock.calls[1][0]).toMatchObject({ data: { disabledAt: null } });

    db.user.findFirst.mockResolvedValue({ email: "boss@example.com" });
    await expect(actions.setUserDisabled("u2", true)).resolves.toMatchObject({ ok: false, error: "adminAccount" });
    await expect(actions.setUserDisabled("u2", "yes")).resolves.toMatchObject({ ok: false, error: "invalid" });
    expect(db.user.update).toHaveBeenCalledTimes(2);
  });

  it("approves a pending top-up once and adds its credits to the event", async () => {
    tx.payment.updateMany.mockResolvedValueOnce({ count: 1 });
    tx.payment.findUniqueOrThrow.mockResolvedValueOnce({ eventId: "e1", credits: 500 });
    await expect(actions.decideTopUp("p1", true)).resolves.toMatchObject({ ok: true });
    expect(tx.payment.updateMany.mock.calls[0][0]).toMatchObject({ where: { id: "p1", status: "PENDING" }, data: { status: "PAID" } });
    expect(tx.event.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { messageCredits: { increment: 500 } } });

    tx.payment.updateMany.mockResolvedValueOnce({ count: 0 }); // already decided
    await expect(actions.decideTopUp("p1", true)).resolves.toMatchObject({ ok: false, error: "notFound" });
    expect(tx.event.update).toHaveBeenCalledTimes(1);
  });

  it("validates WhatsApp settings and keeps stored secrets when left blank", async () => {
    const config = {
      phoneNumberId: "1234567890",
      wabaId: "9876543210",
      graphVersion: "v21.0",
      templates: { invite: "event_invitation", reminder: "rsvp_reminder", dayBefore: "event_day_before" },
      languages: { en: "en", si: "si", ta: "ta" },
    };
    await expect(actions.saveWhatsApp({ config, secrets: { accessToken: "", appSecret: "" } })).resolves.toMatchObject({ ok: true });
    expect(saveChannel).toHaveBeenCalledWith("whatsapp", config, {});
    await expect(actions.saveWhatsApp({ config: { ...config, templates: { ...config.templates, invite: "Bad Name" } } })).resolves.toMatchObject({ ok: false });
  });

  const plans = {
    ESSENTIAL: { LKR: "5000", USD: "20", households: "150" },
    SIGNATURE: { LKR: "13000", USD: "48", households: "500" },
    HERITAGE: { LKR: "25000", USD: "90", households: "" },
  };

  it("saves plan prices and limits as numbers and clears the cached settings", async () => {
    await expect(actions.savePlans(plans)).resolves.toMatchObject({ ok: true });
    expect(db.setting.upsert.mock.calls[0][0]).toMatchObject({ where: { key: "plans" }, update: { value: { ESSENTIAL: { LKR: 5000, USD: 20, households: 150 }, HERITAGE: { households: null } } } });
    expect(updateTag).toHaveBeenCalledWith("settings");
  });

  it("refuses prices that are not rising, and saves nothing for anyone but an admin", async () => {
    await expect(actions.savePlans({ ...plans, SIGNATURE: { ...plans.SIGNATURE, LKR: "4000" } })).resolves.toMatchObject({ ok: false, fieldErrors: { "SIGNATURE.LKR": "priceOrder" } });
    await expect(actions.savePlans({ ...plans, ESSENTIAL: { ...plans.ESSENTIAL, LKR: "free" } })).resolves.toMatchObject({ ok: false, fieldErrors: { "ESSENTIAL.LKR": "invalidNumber" } });
    requirePlatformAdmin.mockRejectedValue(new Error("NEXT_NOT_FOUND"));
    await expect(actions.savePlans(plans)).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(actions.saveSite({ support: { whatsapp: "", email: "" }, signupsOpen: false })).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(actions.setTemplateActive("t1", false)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(db.setting.upsert).not.toHaveBeenCalled();
    expect(db.template.updateMany).not.toHaveBeenCalled();
  });

  it("saves the support contact and the sign-ups switch", async () => {
    await expect(actions.saveSite({ support: { whatsapp: "+94 77 123 4567", email: "help@example.com" }, signupsOpen: false })).resolves.toMatchObject({ ok: true });
    expect(db.setting.upsert.mock.calls.map((c) => [c[0].where.key, c[0].update.value])).toEqual([
      ["support", { whatsapp: "+94 77 123 4567", email: "help@example.com" }],
      ["signups", { open: false }],
    ]);
    await expect(actions.saveSite({ support: { whatsapp: "ring me", email: "" }, signupsOpen: true })).resolves.toMatchObject({ ok: false, fieldErrors: { "support.whatsapp": "invalidPhone" } });
  });

  it("hides and shows a template", async () => {
    db.template.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(actions.setTemplateActive("t1", false)).resolves.toMatchObject({ ok: true });
    expect(db.template.updateMany).toHaveBeenCalledWith({ where: { id: "t1" }, data: { isActive: false } });
    db.template.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(actions.setTemplateActive("gone", true)).resolves.toMatchObject({ ok: false, error: "notFound" });
  });

  it("creates a coupon with its code in capitals and its last day as the end of that day in Sri Lanka", async () => {
    db.coupon.findUnique.mockResolvedValueOnce(null);
    await expect(actions.createCoupon({ code: "new year 20", kind: "PERCENT", value: "20", maxUses: "50", expires: "2027-01-31" })).resolves.toMatchObject({ ok: true });
    expect(db.coupon.create).toHaveBeenCalledWith({ data: { code: "NEWYEAR20", kind: "PERCENT", value: 20, maxUses: 50, expiresAt: new Date("2027-01-31T18:29:59.999Z") } });
  });

  it("refuses a code that exists, a percentage over 100, and anyone but an admin", async () => {
    db.coupon.findUnique.mockResolvedValueOnce({ id: "c1" });
    await expect(actions.createCoupon({ code: "GIFT", kind: "FIXED", value: "1000", maxUses: "", expires: "" })).resolves.toMatchObject({ ok: false, error: "couponTaken", fieldErrors: { code: "couponTaken" } });
    await expect(actions.createCoupon({ code: "GIFT", kind: "PERCENT", value: "120", maxUses: "", expires: "" })).resolves.toMatchObject({ ok: false, fieldErrors: { value: "couponPercent" } });
    requirePlatformAdmin.mockRejectedValue(new Error("NEXT_NOT_FOUND"));
    await expect(actions.createCoupon({ code: "GIFT2", kind: "FIXED", value: "1000", maxUses: "", expires: "" })).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(actions.setCouponActive("c1", false)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(db.coupon.create).not.toHaveBeenCalled();
    expect(db.coupon.updateMany).not.toHaveBeenCalled();
  });

  it("switches a coupon off and on", async () => {
    db.coupon.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(actions.setCouponActive("c1", false)).resolves.toMatchObject({ ok: true });
    expect(db.coupon.updateMany).toHaveBeenCalledWith({ where: { id: "c1" }, data: { isActive: false } });
    db.coupon.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(actions.setCouponActive("gone", true)).resolves.toMatchObject({ ok: false, error: "notFound" });
  });
});

describe("error log", () => {
  it("is platform-admin only", async () => {
    requirePlatformAdmin.mockRejectedValue(new Error("NEXT_NOT_FOUND"));
    await expect(actions.removeError("e1")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(actions.clearErrors()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(db.errorLog.deleteMany).not.toHaveBeenCalled();
  });

  it("removes one entry, or all of them", async () => {
    db.errorLog.deleteMany.mockResolvedValueOnce({ count: 1 });
    await expect(actions.removeError("e1")).resolves.toMatchObject({ ok: true });
    expect(db.errorLog.deleteMany).toHaveBeenLastCalledWith({ where: { id: "e1" } });
    db.errorLog.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(actions.removeError("gone")).resolves.toMatchObject({ ok: false, error: "notFound" });
    await expect(actions.removeError("")).resolves.toMatchObject({ ok: false });
    db.errorLog.deleteMany.mockResolvedValueOnce({ count: 12 });
    await expect(actions.clearErrors()).resolves.toMatchObject({ ok: true });
    expect(db.errorLog.deleteMany).toHaveBeenLastCalledWith({});
  });
});
