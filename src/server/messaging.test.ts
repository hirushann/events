import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next-intl/server", () => ({
  getTranslations: async ({ locale, namespace }: { locale: string; namespace: string }) => (key: string, v?: Record<string, unknown>) =>
    `${locale}:${namespace}.${key}${v ? JSON.stringify(v) : ""}`,
}));

const wa = {
  phoneNumberId: "1234567890",
  wabaId: "999999",
  graphVersion: "v21.0",
  templates: { invite: "event_invitation", reminder: "rsvp_reminder", dayBefore: "event_day_before" },
  languages: { en: "en", si: "si", ta: "ta" },
  accessToken: "x".repeat(30),
  appSecret: "s".repeat(20),
  verifyToken: "v".repeat(20),
};
const whatsappAccount = vi.fn(async (): Promise<typeof wa | null> => wa);
vi.mock("./channels", () => ({ whatsappAccount }));
const sms = { name: "test", send: vi.fn<(to: string, text: string) => Promise<{ id: string }>>(async () => ({ id: "sms-1" })) };
const smsProvider = vi.fn(async (): Promise<typeof sms | null> => sms);
vi.mock("./sms", () => ({ smsProvider }));
vi.mock("./guest", () => ({
  cardSig: () => "sig",
  eventLanguages: (e: { languages: string[] }) => e.languages,
  getGuestEvent: async () => ({ card: { hash: "abc" } }),
  guestUrl: (slug: string, _l: string[], locale: string, token: string) => `https://app.test/e/${slug}/${locale}?t=${token}`,
  householdLocale: (pref: string | null, langs: string[]) => (pref && langs.includes(pref) ? pref : langs[0]),
}));
const sendTemplate = vi.fn();
const sendText = vi.fn<(account: unknown, to: string, body: string) => Promise<string>>(async () => "wamid.reply");
class WhatsAppError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
  }
}
vi.mock("./whatsapp", () => ({ sendTemplate, sendText, WhatsAppError, UNREACHABLE_CODES: new Set([131026]) }));

const db = {
  event: { findFirst: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  household: { findMany: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
  message: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn<(args: { where: object; data: Record<string, unknown> }) => Promise<{ count: number }>>(async () => ({ count: 1 })) },
  rSVP: { upsert: vi.fn((a: unknown) => a) },
  $transaction: vi.fn(async (ops: unknown) => ops),
};
vi.mock("./db", () => ({ db }));

process.env.NEXT_PUBLIC_APP_URL = "https://app.test";
const { sendBatch, handleWebhook, resolveShortLink } = await import("./messaging");

const fn = { id: "f1", name: "Reception", startsAt: new Date("2030-02-14T13:00:00Z"), venueName: "Cinnamon Grand", venueAddress: null, mapUrl: null };
const event = { id: "e1", slug: "amaya-dinuk", title: "Amaya & Dinuk", status: "PUBLISHED", languages: ["en", "si"], timezone: "Asia/Colombo", rsvpDeadline: null, deletedAt: null, functions: [fn] };
const household = (id: string, extra: object = {}) => ({
  id, name: `${id} family`, phone: "077 123 4567", inviteToken: `token-${id}-xxxxxxxxxxxx`, preferredLanguage: null, optedOutAt: null, invitations: [{ functionId: "f1" }], ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  whatsappAccount.mockResolvedValue(wa);
  smsProvider.mockResolvedValue(sms);
  db.event.findFirst.mockResolvedValue(event);
  db.event.updateMany.mockResolvedValue({ count: 1 }); // credits available
  db.message.findFirst.mockResolvedValue(null);
  db.message.create.mockImplementation(async ({ data }: { data: { householdId: string; channel: string } }) => ({ id: `m-${data.householdId}-${data.channel}` }));
  sendTemplate.mockResolvedValue("wamid.1");
});

describe("sendBatch", () => {
  it("sends the invitation template with card header, body params, quick replies and personal-link button", async () => {
    db.household.findMany.mockResolvedValue([household("a", { preferredLanguage: "si" })]);
    await expect(sendBatch("e1", ["a"], { type: "invite" })).resolves.toEqual({ sent: 1, failed: 0, skipped: 0, noCredits: false });

    expect(db.event.updateMany).toHaveBeenCalledWith({ where: { id: "e1", messageCredits: { gte: 1 } }, data: { messageCredits: { decrement: 1 } } });
    const [account, to, template, language, components] = sendTemplate.mock.calls[0];
    expect([account, to, template, language]).toEqual([wa, "94771234567", "event_invitation", "si"]);
    expect(components).toEqual([
      { type: "header", parameters: [{ type: "image", image: { link: "https://app.test/e/amaya-dinuk/card/abc-sig.jpg" } }] },
      { type: "body", parameters: [{ type: "text", text: "a family" }, { type: "text", text: "Amaya & Dinuk" }, { type: "text", text: expect.any(String) }] },
      { type: "button", sub_type: "quick_reply", index: "0", parameters: [{ type: "payload", payload: "rsvp:yes:m-a-WHATSAPP" }] },
      { type: "button", sub_type: "quick_reply", index: "1", parameters: [{ type: "payload", payload: "rsvp:no:m-a-WHATSAPP" }] },
      { type: "button", sub_type: "url", index: "2", parameters: [{ type: "text", text: "token-a-xxxxxxxxxxxx" }] },
    ]);
    expect(db.message.update).toHaveBeenCalledWith({ where: { id: "m-a-WHATSAPP" }, data: expect.objectContaining({ status: "SENT", providerMessageId: "wamid.1" }) });
  });

  it("skips opted-out, phone-less and already-messaged households, and stops when credits run out", async () => {
    db.household.findMany.mockResolvedValue([household("out", { optedOutAt: new Date() }), household("nophone", { phone: null }), household("dup"), household("a"), household("b")]);
    db.message.findFirst.mockImplementation(async ({ where }: { where: { householdId: string } }) => (where.householdId === "dup" ? { id: "x" } : null));
    db.event.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    await expect(sendBatch("e1", ["out", "nophone", "dup", "a", "b"], { type: "reminder", days: 7 })).resolves.toEqual({ sent: 1, failed: 0, skipped: 4, noCredits: true });
    expect(sendTemplate).toHaveBeenCalledTimes(1);
    expect(sendTemplate.mock.calls[0][2]).toBe("rsvp_reminder");
  });

  it("refunds and falls back to SMS when the number isn't on WhatsApp, but not for other errors", async () => {
    db.household.findMany.mockResolvedValue([household("a")]);
    sendTemplate.mockRejectedValueOnce(new WhatsAppError("undeliverable", 131026));
    await expect(sendBatch("e1", ["a"], { type: "invite" })).resolves.toMatchObject({ sent: 1 });
    expect(db.event.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { messageCredits: { increment: 1 } } });
    expect(db.event.updateMany.mock.calls[1][0].where).toEqual({ id: "e1", messageCredits: { gte: 2 } }); // SMS costs 2
    expect(sms.send).toHaveBeenCalledWith("94771234567", expect.stringContaining("en:messaging.sms.invite"));

    sendTemplate.mockRejectedValueOnce(new WhatsAppError("bad token", 190));
    await expect(sendBatch("e1", ["a"], { type: "invite" })).resolves.toMatchObject({ failed: 1 });
    expect(sms.send).toHaveBeenCalledTimes(1);
  });

  it("uses SMS only when WhatsApp isn't connected, and does nothing for drafts", async () => {
    whatsappAccount.mockResolvedValue(null);
    db.household.findMany.mockResolvedValue([household("a")]);
    await sendBatch("e1", ["a"], { type: "dayBefore", functionId: "f1" });
    expect(sendTemplate).not.toHaveBeenCalled();
    expect(sms.send.mock.calls[0][1]).toContain("https://app.test/i/token-a-xxxxxxxxxxxx/map/f1");

    db.event.findFirst.mockResolvedValueOnce({ ...event, status: "DRAFT" });
    await expect(sendBatch("e1", ["a"], { type: "invite" })).resolves.toMatchObject({ sent: 0, skipped: 1 });
  });
});

describe("handleWebhook", () => {
  const wrap = (value: object) => ({ object: "whatsapp_business_account", entry: [{ changes: [{ value }] }] });

  it("moves statuses forward and refunds + falls back to SMS on an async 'not on WhatsApp' failure", async () => {
    db.message.findFirst.mockResolvedValueOnce({ id: "m1", status: "SENT", deliveredAt: null, eventId: "e1", householdId: "a", kind: "wa:invite", cost: 1 });
    await handleWebhook(wrap({ statuses: [{ id: "wamid.1", status: "read", timestamp: "1800000000" }] }));
    expect(db.message.updateMany.mock.calls[0][0]).toMatchObject({ where: { id: "m1", status: "SENT" }, data: { status: "READ", readAt: new Date(1800000000 * 1000) } });

    db.message.findFirst.mockResolvedValueOnce({ id: "m2", status: "SENT", deliveredAt: null, eventId: "e1", householdId: "a", kind: "wa:invite", cost: 1 });
    db.household.findFirst.mockResolvedValueOnce(household("a"));
    await handleWebhook(wrap({ statuses: [{ id: "wamid.2", status: "failed", timestamp: "1", errors: [{ code: 131026, title: "undeliverable" }] }] }));
    expect(db.message.updateMany.mock.calls[1][0].data).toMatchObject({ status: "FAILED", cost: 0 });
    expect(db.event.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { messageCredits: { increment: 1 } } });
    expect(sms.send).toHaveBeenCalledOnce();
  });

  it("refunds and falls back only once when the same failure arrives twice at the same time", async () => {
    db.message.findFirst.mockResolvedValueOnce({ id: "m3", status: "SENT", deliveredAt: null, eventId: "e1", householdId: "a", kind: "wa:invite", cost: 1 });
    db.message.updateMany.mockResolvedValueOnce({ count: 0 }); // the other callback already moved it to FAILED
    await handleWebhook(wrap({ statuses: [{ id: "wamid.3", status: "failed", timestamp: "1", errors: [{ code: 131026, title: "undeliverable" }] }] }));
    expect(db.event.update).not.toHaveBeenCalled();
    expect(sms.send).not.toHaveBeenCalled();
  });

  const replyHousehold = (functions = [fn], invitations = [{ functionId: "f1" }]) => ({
    ...household("a"),
    eventId: "e1",
    event: { ...event, functions },
    guests: [{ id: "g1" }, { id: "g2" }],
    invitations,
  });
  const quickReply = (payload: string, from = "94771234567", id = `wamid.in-${Math.random()}`) => wrap({ messages: [{ from, id, type: "button", button: { payload } }] });

  it("records a one-tap RSVP for every member of a single-function invitation and thanks them", async () => {
    db.message.findFirst.mockResolvedValueOnce({ id: "m1", householdId: "a" });
    db.household.findFirst.mockResolvedValueOnce(replyHousehold());
    await handleWebhook(quickReply("rsvp:no:m1"));
    const upserts = db.$transaction.mock.calls[0][0] as { where: unknown; update: { status: string } }[];
    expect(upserts.map((u) => [u.where, u.update.status])).toEqual([
      [{ guestId_functionId: { guestId: "g1", functionId: "f1" } }, "DECLINED"],
      [{ guestId_functionId: { guestId: "g2", functionId: "f1" } }, "DECLINED"],
    ]);
    expect(sendText.mock.calls[0][2]).toContain("en:messaging.ack.declined");
  });

  it("sends the link instead for multi-function events, and ignores replies from another number", async () => {
    db.message.findFirst.mockResolvedValueOnce({ id: "m1", householdId: "a" });
    db.household.findFirst.mockResolvedValueOnce(replyHousehold([fn, { ...fn, id: "f2" }]));
    await handleWebhook(quickReply("rsvp:yes:m1"));
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(sendText.mock.calls[0][2]).toContain("messaging.ack.choose");

    db.message.findFirst.mockResolvedValueOnce({ id: "m1", householdId: "a" });
    db.household.findFirst.mockResolvedValueOnce(replyHousehold());
    await handleWebhook(quickReply("rsvp:yes:m1", "94770000000"));
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(sendText).toHaveBeenCalledTimes(1);
  });

  it("opts a number out of every event on STOP, once per inbound message id", async () => {
    db.household.findMany.mockResolvedValue([household("a", { eventId: "e1" }), household("b", { eventId: "e2", phone: "+94 77 123 4567" }), household("c", { phone: "0711111111" })]);
    const stop = wrap({ messages: [{ from: "94771234567", id: "wamid.stop1", type: "text", text: { body: "Stop" } }] });
    await handleWebhook(stop);
    await handleWebhook(stop); // Meta retry
    expect(db.household.updateMany).toHaveBeenCalledTimes(1);
    expect(db.household.updateMany.mock.calls[0][0]).toMatchObject({ where: { id: { in: ["a", "b"] } }, data: { optedOutAt: expect.any(Date) } });
    expect(sendText.mock.calls[0][2]).toContain("messaging.ack.optedOut");
  });
});

describe("short links", () => {
  it("go to the personal page or a function's map", async () => {
    db.household.findFirst.mockResolvedValue({ ...household("a"), event });
    await expect(resolveShortLink("token-a-xxxxxxxxxxxx", [])).resolves.toBe("https://app.test/e/amaya-dinuk/en?t=token-a-xxxxxxxxxxxx");
    await expect(resolveShortLink("token-a-xxxxxxxxxxxx", ["map", "f1"])).resolves.toBe("https://www.google.com/maps/search/?api=1&query=Cinnamon%20Grand");
    await expect(resolveShortLink("bad token", [])).resolves.toBeNull();
  });
});

describe("webhook signature", async () => {
  vi.doUnmock("./whatsapp");
  const { validSignature } = await vi.importActual<typeof import("./whatsapp")>("./whatsapp");
  it("accepts Meta's sha256 HMAC of the raw body only", () => {
    const body = '{"object":"whatsapp_business_account"}';
    const sig = `sha256=${createHmac("sha256", "secret").update(body).digest("hex")}`;
    expect(validSignature(body, sig, "secret")).toBe(true);
    expect(validSignature(body + " ", sig, "secret")).toBe(false);
    expect(validSignature(body, null, "secret")).toBe(false);
  });
});
