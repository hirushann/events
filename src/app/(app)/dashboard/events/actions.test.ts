import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ refresh: vi.fn(), updateTag }));
vi.mock("@/server/guest", () => ({
  eventTag: (id: string) => `event:${id}`,
  slugTag: (s: string) => `event-slug:${s}`,
  eventLanguages: () => ["si", "en"],
  guestUrl: (slug: string, _all: string[], language: string) => `https://app.test/e/${slug}/${language}`,
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async ({ locale }: { locale: string }) => (key: string, values: Record<string, string>) => `${locale}:${key}:${values.title}:${values.link}`,
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT ${url}`);
  }),
}));

const event = { id: "e1", slug: "kasun-nadeesha", title: "Kasun & Nadeesha", timezone: "Asia/Colombo" };
const requireEventAccess = vi.fn();
const requireUserId = vi.fn();
vi.mock("@/server/access", () => ({ requireEventAccess, requireUserId }));

const db = {
  event: { create: vi.fn(), update: vi.fn(), findUnique: vi.fn() },
  household: { count: vi.fn(async () => 20) },
  template: { findFirst: vi.fn() },
  design: { create: vi.fn() },
  function: {
    aggregate: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn((args: unknown) => args),
  },
  $transaction: vi.fn(),
};
vi.mock("@/server/db", () => ({ db }));

const actions = await import("./actions");
const { verifyPassword } = await import("@/server/password");

const fn = { name: "Poruwa ceremony", startsAt: "2031-12-05T09:30", venueName: "Galle Face Hotel" };
const newEvent = { type: "WEDDING", honorees: ["Kasun", "Nadeesha"], function: fn, languages: ["en", "si"], slug: "kasun-nadeesha" };
const uniqueViolation = Object.assign(new Error("unique"), { code: "P2002" });

beforeEach(() => {
  vi.clearAllMocks();
  requireUserId.mockResolvedValue("u1");
  requireEventAccess.mockResolvedValue({ event, role: "OWNER", userId: "u1" });
});

describe("createEvent", () => {
  it("creates the event with the user as OWNER and the first function in UTC, then redirects", async () => {
    db.event.create.mockResolvedValue({ id: "e9" });
    await expect(actions.createEvent(newEvent)).rejects.toThrow("REDIRECT /dashboard/events/e9/design");
    const { data } = db.event.create.mock.calls[0][0];
    expect(data).toMatchObject({
      type: "WEDDING",
      slug: "kasun-nadeesha",
      title: "Kasun & Nadeesha",
      languages: ["en", "si"],
      members: { create: { userId: "u1", role: "OWNER" } },
    });
    // 09:30 in Colombo (UTC+5:30) is 04:00 UTC; empty optional fields become null.
    expect(data.functions.create.startsAt.toISOString()).toBe("2031-12-05T04:00:00.000Z");
    expect(data.functions.create).toMatchObject({ endsAt: null, mapUrl: null, venueName: "Galle Face Hotel" });
  });

  it("keeps the ceremony style and its auspicious time; drops the time where the ceremony has none", async () => {
    db.event.create.mockResolvedValue({ id: "e9" });
    const nekath = { ...fn, auspiciousAt: "2031-12-05T09:47" };
    await expect(actions.createEvent({ ...newEvent, ceremony: "poruwa", function: nekath })).rejects.toThrow("REDIRECT");
    expect(db.event.create.mock.calls[0][0].data).toMatchObject({ ceremony: "poruwa" });
    expect(db.event.create.mock.calls[0][0].data.functions.create.auspiciousAt.toISOString()).toBe("2031-12-05T04:17:00.000Z");

    await expect(actions.createEvent({ ...newEvent, ceremony: "church", function: { ...nekath, name: "Holy Matrimony" } })).rejects.toThrow("REDIRECT");
    expect(db.event.create.mock.calls[1][0].data).toMatchObject({ ceremony: "church", functions: { create: { auspiciousAt: null } } });

    await expect(actions.createEvent({ ...newEvent, type: "BIRTHDAY", honorees: ["Kasun"], ceremony: "church" })).rejects.toThrow("REDIRECT");
    expect(db.event.create.mock.calls[2][0].data.ceremony).toBeNull();
    await expect(actions.createEvent({ ...newEvent, ceremony: "druid" })).resolves.toMatchObject({ ok: false });
  });

  it("starts from a template seen on someone's invitation, opened in the editor as the card", async () => {
    db.event.create.mockResolvedValue({ id: "e9" });
    db.template.findFirst.mockResolvedValue({ id: "t1", name: "Royal Doors", design: (await import("../../../../../prisma/templates")).STARTER_TEMPLATES[0].design });
    db.design.create.mockResolvedValue({ id: "d1" });
    await expect(actions.createEvent({ ...newEvent, template: "wedding-royal-doors" })).rejects.toThrow("REDIRECT /dashboard/events/e9/design?d=d1");
    expect(db.template.findFirst).toHaveBeenCalledWith({ where: { key: "wedding-royal-doors", isActive: true } });
    expect(db.design.create.mock.calls[0][0].data).toMatchObject({ eventId: "e9", templateId: "t1", format: "card", design: { version: 2 } });
    expect(db.event.update).toHaveBeenCalledWith({ where: { id: "e9" }, data: { cardDesignId: "d1" } });

    db.template.findFirst.mockResolvedValue(null); // retired or unknown template: the normal picker
    await expect(actions.createEvent({ ...newEvent, template: "gone" })).rejects.toThrow("REDIRECT /dashboard/events/e9/design");
  });

  it("returns field errors without touching the DB", async () => {
    const res = await actions.createEvent({ ...newEvent, honorees: ["", ""], slug: "A!", languages: [], function: { ...fn, startsAt: "" } });
    expect(res).toMatchObject({
      ok: false,
      fieldErrors: { honorees: "required", slug: "slugFormat", languages: "pickLanguage", "function.startsAt": "invalidDate" },
    });
    expect(db.event.create).not.toHaveBeenCalled();
  });

  it("reports a taken slug", async () => {
    db.event.create.mockRejectedValueOnce(uniqueViolation);
    await expect(actions.createEvent(newEvent)).resolves.toEqual({ ok: false, error: "slugTaken", fieldErrors: { slug: "slugTaken" } });
  });

  it("requires a session", async () => {
    requireUserId.mockRejectedValue(new Error("REDIRECT /login"));
    await expect(actions.createEvent(newEvent)).rejects.toThrow("REDIRECT /login");
    expect(db.event.create).not.toHaveBeenCalled();
  });
});

describe("checkSlug", () => {
  it("reports availability for valid slugs only", async () => {
    db.event.findUnique.mockResolvedValue(null);
    await expect(actions.checkSlug("Kasun-Nadeesha")).resolves.toEqual({ ok: true, data: { available: true } });
    expect(db.event.findUnique.mock.calls[0][0].where).toEqual({ slug: "kasun-nadeesha" });
    db.event.findUnique.mockResolvedValue({ id: "x" });
    await expect(actions.checkSlug("kasun-nadeesha")).resolves.toEqual({ ok: true, data: { available: false } });
    await expect(actions.checkSlug("-bad")).resolves.toMatchObject({ ok: false });
  });
});

describe("event settings", () => {
  it("each action checks access with the right role before writing", async () => {
    const calls: [() => Promise<unknown>, string][] = [
      [() => actions.renameEvent("e1", { title: "New" }), "COHOST"],
      [() => actions.changeSlug("e1", { slug: "new-slug" }), "COHOST"],
      [() => actions.setEventPassword("e1", { password: "" }), "COHOST"],
      [() => actions.setRsvpDeadline("e1", { rsvpDeadline: "" }), "COHOST"],
      [() => actions.deleteEvent("e1").catch(() => {}), "OWNER"],
      [() => actions.createFunction("e1", fn), "COHOST"],
      [() => actions.updateFunction("e1", "f1", fn), "COHOST"],
      [() => actions.deleteFunction("e1", "f1"), "OWNER"],
      [() => actions.reorderFunctions("e1", []), "COHOST"],
    ];
    db.function.aggregate.mockResolvedValue({ _max: { sortOrder: null } });
    db.function.updateMany.mockResolvedValue({ count: 1 });
    db.function.deleteMany.mockResolvedValue({ count: 1 });
    db.function.findMany.mockResolvedValue([]);
    for (const [call, role] of calls) {
      requireEventAccess.mockClear();
      updateTag.mockClear();
      await call();
      expect(requireEventAccess).toHaveBeenCalledWith("e1", role);
      // Every change expires the cached guest page.
      expect(updateTag).toHaveBeenCalledWith("event:e1");
    }
  });

  it("stops when access is denied", async () => {
    requireEventAccess.mockRejectedValue(new Error("NOT_FOUND"));
    await expect(actions.renameEvent("e1", { title: "x" })).rejects.toThrow("NOT_FOUND");
    await expect(actions.deleteEvent("e1")).rejects.toThrow("NOT_FOUND");
    expect(db.event.update).not.toHaveBeenCalled();
  });

  it("treats a non-string event id as no access", async () => {
    await actions.renameEvent({ id: "e1" }, { title: "x" });
    expect(requireEventAccess).toHaveBeenCalledWith("", "COHOST");
  });

  it("changeSlug also clears a cached 'not found' for the new slug", async () => {
    db.event.update.mockResolvedValueOnce({});
    await actions.changeSlug("e1", { slug: "new-slug" });
    expect(updateTag).toHaveBeenCalledWith("event-slug:new-slug");
  });

  it("changeSlug reports a taken slug", async () => {
    db.event.update.mockRejectedValueOnce(uniqueViolation);
    await expect(actions.changeSlug("e1", { slug: "taken" })).resolves.toMatchObject({ ok: false, error: "slugTaken" });
  });

  it("stores a password hash, never the password, and clears it when empty", async () => {
    await actions.setEventPassword("e1", { password: "secret123" });
    const hash = db.event.update.mock.calls[0][0].data.passwordHash;
    expect(hash).not.toContain("secret123");
    await expect(verifyPassword("secret123", hash)).resolves.toBe(true);
    await expect(verifyPassword("secret124", hash)).resolves.toBe(false);

    await actions.setEventPassword("e1", { password: "" });
    expect(db.event.update.mock.calls[1][0].data).toEqual({ passwordHash: null });

    await expect(actions.setEventPassword("e1", { password: "123" })).resolves.toMatchObject({ fieldErrors: { password: "passwordLength" } });
  });

  it("sets the RSVP deadline to the end of that day in the event's zone", async () => {
    await actions.setRsvpDeadline("e1", { rsvpDeadline: "2026-11-30" });
    expect(db.event.update.mock.calls[0][0].data.rsvpDeadline.toISOString()).toBe("2026-11-30T18:29:00.000Z");
  });

  it("soft-deletes and frees the slug", async () => {
    await expect(actions.deleteEvent("e1")).rejects.toThrow("REDIRECT /dashboard/events");
    const { where, data } = db.event.update.mock.calls[0][0];
    expect(where).toEqual({ id: "e1" });
    expect(data.deletedAt).toBeInstanceOf(Date);
    expect(data.slug).toBe("kasun-nadeesha--deleted-e1");
  });
});

describe("functions", () => {
  it("appends new functions after the last one", async () => {
    db.function.aggregate.mockResolvedValue({ _max: { sortOrder: 2 } });
    await expect(actions.createFunction("e1", fn)).resolves.toEqual({ ok: true, data: undefined });
    expect(db.function.create.mock.calls[0][0].data).toMatchObject({ eventId: "e1", sortOrder: 3, name: "Poruwa ceremony" });
  });

  it("scopes updates and deletes to the event", async () => {
    db.function.updateMany.mockResolvedValue({ count: 0 });
    await expect(actions.updateFunction("e1", "other-events-fn", fn)).resolves.toEqual({ ok: false, error: "notFound" });
    expect(db.function.updateMany.mock.calls[0][0].where).toEqual({ id: "other-events-fn", eventId: "e1" });

    db.function.deleteMany.mockResolvedValue({ count: 0 });
    await expect(actions.deleteFunction("e1", "other-events-fn")).resolves.toEqual({ ok: false, error: "notFound" });
    expect(db.function.deleteMany.mock.calls[0][0].where).toEqual({ id: "other-events-fn", eventId: "e1" });
  });

  it("validates function fields", async () => {
    const res = await actions.updateFunction("e1", "f1", {
      ...fn,
      endsAt: "2031-12-05T08:00",
      mapUrl: "javascript:alert(1)",
      auspiciousAt: "soon",
    });
    expect(res).toMatchObject({ ok: false, fieldErrors: { endsAt: "endBeforeStart", mapUrl: "invalidUrl", auspiciousAt: "invalidDate" } });
    expect(db.function.updateMany).not.toHaveBeenCalled();
  });

  it("reorders only when the ids match the event's functions exactly", async () => {
    db.function.findMany.mockResolvedValue([{ id: "a" }, { id: "b" }]);
    await expect(actions.reorderFunctions("e1", ["b", "a"])).resolves.toEqual({ ok: true, data: undefined });
    expect(db.function.update.mock.calls.map(([args]) => args)).toEqual([
      { where: { id: "b", eventId: "e1" }, data: { sortOrder: 0 } },
      { where: { id: "a", eventId: "e1" }, data: { sortOrder: 1 } },
    ]);

    for (const ids of [["a"], ["a", "a"], ["a", "x"], ["a", "b", "x"]]) {
      await expect(actions.reorderFunctions("e1", ids)).resolves.toEqual({ ok: false, error: "notFound" });
    }
    expect(db.$transaction).toHaveBeenCalledTimes(1);
  });
});

describe("setPublished", () => {
  it("publishes and unpublishes as COHOST and expires the cached guest page", async () => {
    requireEventAccess.mockResolvedValue({ event: { ...event, status: "DRAFT" }, role: "COHOST", userId: "u1" });
    const res = await actions.setPublished("e1", true);
    // What the "you're live" screen shows: the link, the WhatsApp text in the event's first language, a QR code.
    expect(res).toMatchObject({ ok: true, data: { link: "https://app.test/e/kasun-nadeesha/si", text: "si:message:Kasun & Nadeesha:https://app.test/e/kasun-nadeesha/si" } });
    expect(res.ok && res.data?.qr).toMatch(/^data:image\/png;base64,/);
    expect(requireEventAccess).toHaveBeenCalledWith("e1", "COHOST");
    expect(db.event.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { status: "PUBLISHED" } });
    expect(updateTag).toHaveBeenCalledWith("event:e1");
    await expect(actions.setPublished("e1", false)).resolves.toEqual({ ok: true, data: null });
    expect(db.event.update).toHaveBeenLastCalledWith({ where: { id: "e1" }, data: { status: "DRAFT" } });
  });

  it("leaves archived events alone and rejects non-booleans", async () => {
    requireEventAccess.mockResolvedValue({ event: { ...event, status: "ARCHIVED" }, role: "OWNER", userId: "u1" });
    await expect(actions.setPublished("e1", true)).resolves.toMatchObject({ ok: false });
    await expect(actions.setPublished("e1", "yes")).resolves.toMatchObject({ ok: false });
    expect(db.event.update).not.toHaveBeenCalled();
  });
});

describe("past dates", () => {
  it("refuses a new event or a new function dated before today, and still lets an old function be edited", async () => {
    await expect(actions.createEvent({ ...newEvent, function: { ...fn, startsAt: "2020-01-01T10:00" } })).resolves.toMatchObject({
      ok: false,
      fieldErrors: { "function.startsAt": "pastDate" },
    });
    expect(db.event.create).not.toHaveBeenCalled();
    requireEventAccess.mockResolvedValue({ event, role: "COHOST", userId: "u1" });
    await expect(actions.createFunction("e1", { ...fn, startsAt: "2020-01-01T10:00" })).resolves.toMatchObject({ ok: false, fieldErrors: { startsAt: "pastDate" } });
    db.function.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(actions.updateFunction("e1", "f1", { ...fn, startsAt: "2020-01-01T10:00" })).resolves.toMatchObject({ ok: true });
  });

  it("rejects dates that do not exist and years that are not four digits", async () => {
    for (const startsAt of ["2031-02-30T10:00", "202712-01-01T10:00"]) {
      await expect(actions.createEvent({ ...newEvent, function: { ...fn, startsAt } })).resolves.toMatchObject({ fieldErrors: { "function.startsAt": "invalidDate" } });
    }
  });
});

describe("publishing needs a plan once payments are on", () => {
  beforeEach(() => {
    vi.stubEnv("PROTOTYPE_MODE", "");
    vi.stubEnv("PAYMENTS_LK_SECRET_KEY", "sk_test_1");
    vi.stubEnv("PAYMENTS_LK_WEBHOOK_SECRET", "whsec_1");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("refuses to publish an unpaid event, but still lets it go back to draft", async () => {
    requireEventAccess.mockResolvedValue({ event: { ...event, status: "DRAFT", plan: "FREE" }, role: "OWNER", userId: "u1" });
    await expect(actions.setPublished("e1", true)).resolves.toMatchObject({ ok: false, error: "planRequired" });
    expect(db.event.update).not.toHaveBeenCalled();
    await expect(actions.setPublished("e1", false)).resolves.toMatchObject({ ok: true });
  });

  it("refuses to publish when the guest list has outgrown the paid plan", async () => {
    requireEventAccess.mockResolvedValue({ event: { ...event, status: "DRAFT", plan: "ESSENTIAL" }, role: "OWNER", userId: "u1" });
    db.household.count.mockResolvedValueOnce(101);
    await expect(actions.setPublished("e1", true)).resolves.toMatchObject({ ok: false, error: "planOutgrown" });
    expect(db.event.update).not.toHaveBeenCalled();
  });

  it("publishes an event with a paid plan", async () => {
    requireEventAccess.mockResolvedValue({ event: { ...event, status: "DRAFT", plan: "ESSENTIAL" }, role: "OWNER", userId: "u1" });
    await expect(actions.setPublished("e1", true)).resolves.toMatchObject({ ok: true });
  });

  it("needs a plan in prototype mode too, and stays free without payment keys", async () => {
    vi.stubEnv("PROTOTYPE_MODE", "true");
    requireEventAccess.mockResolvedValue({ event: { ...event, status: "DRAFT", plan: "FREE" }, role: "OWNER", userId: "u1" });
    await expect(actions.setPublished("e1", true)).resolves.toMatchObject({ ok: false, error: "planRequired" });
    vi.stubEnv("PAYMENTS_LK_SECRET_KEY", "");
    await expect(actions.setPublished("e1", true)).resolves.toMatchObject({ ok: true });
  });
});

describe("setCeremony", () => {
  it("sets or clears a wedding's ceremony style and refreshes the guest page", async () => {
    requireEventAccess.mockResolvedValue({ event: { ...event, type: "WEDDING" }, role: "COHOST", userId: "u1" });
    await expect(actions.setCeremony("e1", { ceremony: "church" })).resolves.toMatchObject({ ok: true });
    expect(requireEventAccess).toHaveBeenCalledWith("e1", "COHOST");
    expect(db.event.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { ceremony: "church" } });
    expect(updateTag).toHaveBeenCalledWith("event:e1");
    await actions.setCeremony("e1", { ceremony: "" });
    expect(db.event.update).toHaveBeenLastCalledWith({ where: { id: "e1" }, data: { ceremony: null } });
    await expect(actions.setCeremony("e1", { ceremony: "druid" })).resolves.toMatchObject({ ok: false });
  });

  it("doesn't apply to birthdays and other types", async () => {
    requireEventAccess.mockResolvedValue({ event: { ...event, type: "BIRTHDAY" }, role: "COHOST", userId: "u1" });
    await expect(actions.setCeremony("e1", { ceremony: "church" })).resolves.toMatchObject({ ok: false });
    expect(db.event.update).not.toHaveBeenCalled();
  });
});
