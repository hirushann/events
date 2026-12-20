import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("next/server", async (orig) => ({ ...(await orig<object>()), connection: async () => {} }));
const jar = new Map<string, { value: string; opts?: Record<string, unknown> }>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name)!.value } : undefined),
    set: (name: string, value: string, opts: Record<string, unknown>) => jar.set(name, { value, opts }),
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
}));
const db = {
  event: { findFirst: vi.fn(), findUniqueOrThrow: vi.fn(async () => ({ plan: "FREE" })) },
  design: { findFirst: vi.fn(async () => null) },
  household: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), updateMany: vi.fn(), count: vi.fn(async () => 0) },
  function: { findMany: vi.fn() },
  question: { findMany: vi.fn() },
  wish: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
  $transaction: vi.fn(async () => true), // saveRsvp reports whether it wrote
};
vi.mock("@/server/db", () => ({ db }));
vi.mock("@/server/render", () => ({ renderHash: () => "hash" }));

process.env.AUTH_SECRET = "test-secret";
const { hashPassword } = await import("@/server/password");
const { findHousehold, hasGatePass, isPreview, previewKey } = await import("@/server/guest");
const { markOpened, startOpenRsvp, submitRsvp, unlockEvent } = await import("./actions");

const form = (password: string) => {
  const fd = new FormData();
  fd.set("password", password);
  return fd;
};
const eventRow = (passwordHash: string | null) => ({
  id: "e1",
  slug: "amaya-dinuk",
  title: "Amaya & Dinuk",
  honorees: ["Amaya", "Dinuk"],
  timezone: "Asia/Colombo",
  languages: ["en"],
  passwordHash,
  rsvpDeadline: null as Date | null,
  openRsvp: false,
  status: "PUBLISHED",
  page: null,
  functions: [],
  cardDesignId: null,
});

beforeEach(() => {
  jar.clear();
  vi.clearAllMocks();
});

describe("password gate", () => {
  it("sets an HttpOnly pass only for the right password", async () => {
    const hash = await hashPassword("secret123");
    db.event.findFirst.mockResolvedValue(eventRow(hash));

    await expect(unlockEvent("amaya-dinuk", null, form("nope"))).resolves.toMatchObject({ ok: false, error: "wrongPassword" });
    expect(await hasGatePass("e1", hash)).toBe(false);

    await expect(unlockEvent("amaya-dinuk", null, form("secret123"))).resolves.toMatchObject({ ok: true });
    expect(jar.get("ep_e1")?.opts).toMatchObject({ httpOnly: true, sameSite: "lax" });
    expect(await hasGatePass("e1", hash)).toBe(true);
  });

  it("invalidates passes when the password changes", async () => {
    const hash = await hashPassword("secret123");
    db.event.findFirst.mockResolvedValue(eventRow(hash));
    await unlockEvent("amaya-dinuk", null, form("secret123"));
    expect(await hasGatePass("e1", await hashPassword("secret123"))).toBe(false); // new salt = new hash
  });

  it("rejects forged cookies and events without a password", async () => {
    jar.set("ep_e1", { value: "forged" });
    expect(await hasGatePass("e1", "scrypt$a$b")).toBe(false);
    db.event.findFirst.mockResolvedValue(eventRow(null));
    await expect(unlockEvent("amaya-dinuk", null, form("anything"))).resolves.toMatchObject({ ok: false });
    expect(jar.has("ep_e1")).toBe(true); // untouched: still only the forged value
  });
});

describe("findHousehold", () => {
  it("only queries well-formed tokens, scoped to the event and live households", async () => {
    for (const bad of [undefined, ["a"], "short", "has spaces in it ok?", "x".repeat(65)]) {
      expect(await findHousehold("e1", bad)).toBeNull();
    }
    expect(db.household.findFirst).not.toHaveBeenCalled();

    db.household.findFirst.mockResolvedValue({ name: "Perera family", invitations: [] });
    await findHousehold("e1", "efirKmHVX_8WUkVQOIsq50bpARNIVtcE");
    expect(db.household.findFirst.mock.calls[0][0].where).toEqual({
      eventId: "e1",
      inviteToken: "efirKmHVX_8WUkVQOIsq50bpARNIVtcE",
      deletedAt: null,
    });
  });
});

describe("submitRsvp", () => {
  const TOKEN = "efirKmHVX_8WUkVQOIsq50bpARNIVtcE";
  const household = {
    id: "h1",
    name: "Perera family",
    seatCap: 2,
    plusOne: false,
    invitations: [{ functionId: "f1" }],
    wishes: [] as { message: string }[],
    guests: [{ id: "g1", name: "Sunil", addedByGuest: false, answers: null, rsvps: [] }],
  };
  beforeEach(() => {
    db.event.findFirst.mockResolvedValue(eventRow(null));
    db.household.findFirst.mockResolvedValue(household);
    db.function.findMany.mockResolvedValue([{ id: "f1" }]);
    db.question.findMany.mockResolvedValue([
      { id: "q1", label: "Meal", type: "SINGLE_CHOICE", options: ["Veg", "Fish"], required: true, functionId: "f1" },
    ]);
  });
  const reply = (answers: object) => ({ people: [{ id: "g1", responses: { f1: "ATTENDING" }, answers }] });

  it("saves a valid reply in one transaction, scoped to the token's household", async () => {
    await expect(submitRsvp("amaya-dinuk", TOKEN, reply({ q1: "Veg" }))).resolves.toEqual({ ok: true, data: undefined });
    expect(db.household.findFirst.mock.calls[0][0].where).toEqual({ eventId: "e1", inviteToken: TOKEN, deletedAt: null });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
  });

  it("keeps the household's note to the hosts as one Wish, replaced or removed on a later reply", async () => {
    db.wish.findFirst.mockResolvedValueOnce(null);
    await submitRsvp("amaya-dinuk", TOKEN, { ...reply({ q1: "Veg" }), note: "  Wishing you both every happiness  " });
    expect(db.wish.create).toHaveBeenCalledWith({ data: { eventId: "e1", householdId: "h1", authorName: "Perera family", message: "Wishing you both every happiness" } });

    db.wish.findFirst.mockResolvedValueOnce({ id: "w1" });
    await submitRsvp("amaya-dinuk", TOKEN, { ...reply({ q1: "Veg" }), note: "Congratulations!" });
    expect(db.wish.update).toHaveBeenCalledWith({ where: { id: "w1" }, data: { message: "Congratulations!", authorName: "Perera family" } });

    db.wish.findFirst.mockResolvedValueOnce({ id: "w1" });
    await submitRsvp("amaya-dinuk", TOKEN, { ...reply({ q1: "Veg" }), note: "" });
    expect(db.wish.deleteMany).toHaveBeenCalledWith({ where: { eventId: "e1", householdId: "h1" } });

    // A reply sent without the note field (an old open tab) leaves an earlier note alone.
    vi.clearAllMocks();
    await submitRsvp("amaya-dinuk", TOKEN, reply({ q1: "Veg" }));
    expect(db.wish.findFirst).not.toHaveBeenCalled();
    await expect(submitRsvp("amaya-dinuk", TOKEN, { ...reply({ q1: "Veg" }), note: "x".repeat(601) })).resolves.toMatchObject({ ok: false });
  });

  it("refuses replies while the event is a draft", async () => {
    db.event.findFirst.mockResolvedValueOnce({ ...eventRow(null), status: "DRAFT" });
    await expect(submitRsvp("amaya-dinuk", TOKEN, reply({ q1: "Veg" }))).resolves.toMatchObject({ ok: false, error: "notPublished" });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("validates on the server: required questions, unknown tokens, deadline", async () => {
    await expect(submitRsvp("amaya-dinuk", TOKEN, reply({}))).resolves.toMatchObject({ ok: false, error: "questionRequired" });
    db.household.findFirst.mockResolvedValueOnce(null);
    await expect(submitRsvp("amaya-dinuk", TOKEN, reply({ q1: "Veg" }))).resolves.toMatchObject({ ok: false, error: "notFound" });
    db.event.findFirst.mockResolvedValueOnce({ ...eventRow(null), rsvpDeadline: new Date("2020-01-01") });
    await expect(submitRsvp("amaya-dinuk", TOKEN, reply({ q1: "Veg" }))).resolves.toMatchObject({ ok: false, error: "closed" });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("startOpenRsvp", () => {
  const input = { name: "Kasun", phone: "077 123 4567" };
  it("only works when the host opened the link", async () => {
    db.event.findFirst.mockResolvedValue(eventRow(null));
    await expect(startOpenRsvp("amaya-dinuk", input)).resolves.toMatchObject({ ok: false, error: "notFound" });
  });

  it("never hands out an invited household's link for its phone (in any format); else creates a self-added one", async () => {
    db.event.findFirst.mockResolvedValue({ ...eventRow(null), openRsvp: true, functions: [{ id: "f1" }] });
    db.household.findMany.mockResolvedValueOnce([{ phone: "+94771234567" }]);
    await expect(startOpenRsvp("amaya-dinuk", input)).resolves.toEqual({ ok: false, error: "alreadyInvited" });
    expect(db.household.create).not.toHaveBeenCalled();
    // Only phone numbers are read for the check: no token, name or reply of an existing household is loaded.
    expect(db.household.findMany.mock.calls[0][0].select).toEqual({ phone: true });

    db.household.findMany.mockResolvedValueOnce([]);
    const res = await startOpenRsvp("amaya-dinuk", input);
    expect(db.household.create.mock.calls[0][0].data).toMatchObject({
      eventId: "e1",
      name: "Kasun",
      selfAdded: true,
      seatCap: 1,
      guests: { create: { name: "Kasun" } },
      invitations: { create: [{ functionId: "f1" }] },
    });
    expect(res.ok && res.data.token).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });

  it("needs the password pass on a protected event (its token would open the page)", async () => {
    db.event.findFirst.mockResolvedValue({ ...eventRow(await hashPassword("secret123")), openRsvp: true, functions: [] });
    await expect(startOpenRsvp("amaya-dinuk", input)).resolves.toMatchObject({ ok: false, error: "notFound" });
    expect(db.household.findMany).not.toHaveBeenCalled();
  });

  it("refuses once the event's paid plan has no room, like any household the host adds", async () => {
    db.event.findFirst.mockResolvedValue({ ...eventRow(null), openRsvp: true, functions: [] });
    db.household.findMany.mockResolvedValueOnce([]);
    db.event.findUniqueOrThrow.mockResolvedValueOnce({ plan: "ESSENTIAL" });
    db.household.count.mockResolvedValueOnce(100);
    await expect(startOpenRsvp("amaya-dinuk", { name: "Nimal", phone: "071 555 0000" })).resolves.toEqual({ ok: false, error: "full" });
    expect(db.household.create).not.toHaveBeenCalled();
  });

  it("rate-limits lookups per IP", async () => {
    db.event.findFirst.mockResolvedValue({ ...eventRow(null), openRsvp: true, functions: [] });
    db.household.findMany.mockResolvedValue([{ inviteToken: "existing", phone: "+94771234567" }]);
    const results = [];
    for (let i = 0; i < 22; i++) results.push(await startOpenRsvp("amaya-dinuk", input));
    expect(results.at(-1)).toMatchObject({ ok: false, error: "rateLimited" });
  });
});

describe("markOpened", () => {
  const token = "efirKmHVX_8WUkVQOIsq50bpARNIVtcE";
  it("notes the first open of a personal link on a published event, and nothing else", async () => {
    db.event.findFirst.mockResolvedValue(eventRow(null));
    await expect(markOpened("amaya-dinuk", token)).resolves.toMatchObject({ ok: true });
    const call = db.household.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ eventId: "e1", inviteToken: token, deletedAt: null, openedAt: null });
    expect(call.data.openedAt).toBeInstanceOf(Date);

    await expect(markOpened("amaya-dinuk", "not a token")).resolves.toMatchObject({ ok: false });
    db.event.findFirst.mockResolvedValue({ ...eventRow(null), status: "DRAFT" });
    await expect(markOpened("amaya-dinuk", token)).resolves.toMatchObject({ ok: false });
    expect(db.household.updateMany).toHaveBeenCalledTimes(1);
  });
});

describe("draft preview key", () => {
  it("is per event and can't be guessed from another event's key", () => {
    expect(isPreview("e1", previewKey("e1"))).toBe(true);
    expect(isPreview("e2", previewKey("e1"))).toBe(false);
    expect(isPreview("e1", undefined)).toBe(false);
    // Expires: a preview is for checking the draft, not a free published invitation.
    const key = previewKey("e1", Date.UTC(2027, 0, 1));
    expect(isPreview("e1", key, Date.UTC(2027, 0, 14))).toBe(true);
    expect(isPreview("e1", key, Date.UTC(2027, 0, 16))).toBe(false);
    expect(isPreview("e1", `${(Date.UTC(2030, 0, 1)).toString(36)}.${key.split(".")[1]}`, Date.UTC(2027, 0, 1))).toBe(false);
    expect(isPreview("e1", ["x"])).toBe(false);
  });
});
