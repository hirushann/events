import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
const requirePlatformAdmin = vi.fn();
vi.mock("@/server/admin", () => ({ requirePlatformAdmin }));
const saveChannel = vi.fn(async (_k: string, _c: object, s: Record<string, string>) => ({ verifyToken: "existing", ...s }));
vi.mock("@/server/channels", async (orig) => ({ ...(await orig<typeof import("@/server/channels")>()), saveChannel, whatsappAccount: vi.fn() }));
vi.mock("@/server/sms", () => ({ smsProvider: vi.fn() }));
vi.mock("@/server/whatsapp", () => ({ checkConnection: vi.fn() }));
const tx = { payment: { updateMany: vi.fn(), findUniqueOrThrow: vi.fn() }, event: { update: vi.fn() } };
const db = { $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)) };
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
});
