import { beforeEach, describe, expect, it, vi } from "vitest";
import { STARTER_TEMPLATES } from "../../../../../../../prisma/templates";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT ${url}`);
  }),
}));
const after = vi.fn();
vi.mock("next/server", () => ({ after }));

const requireEventAccess = vi.fn();
vi.mock("@/server/access", () => ({ requireEventAccess }));
const storage = {
  storageConfigured: vi.fn(),
  presignUpload: vi.fn(),
  publicUrl: vi.fn((k: string) => `https://cdn.test/${k}`),
  publicHost: () => "cdn.test",
  putObject: vi.fn(),
};
vi.mock("@/server/storage", () => storage);
vi.mock("@/server/render", () => ({ getRender: vi.fn() }));
const bgRemovalEnabled = vi.fn(() => false);
vi.mock("@/server/designs", () => ({ loadEventDesign: vi.fn(), bgRemovalEnabled }));
vi.mock("@/server/guest", () => ({ eventTag: (id: string) => `event:${id}` }));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ updateTag }));

const db = {
  template: { findFirst: vi.fn() },
  design: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn((a: unknown) => a), create: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
  designVersion: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn((a: unknown) => a), update: vi.fn((a: unknown) => a), deleteMany: vi.fn() },
  event: { update: vi.fn((a: unknown) => a) },
  media: { create: vi.fn() },
  $transaction: vi.fn(async (ops: unknown): Promise<unknown> => (typeof ops === "function" ? ops(db) : ops)),
};
vi.mock("@/server/db", () => ({ db }));

const actions = await import("./actions");
const { chooseTemplate, saveDesign: save4, setCardDesign, createUpload } = actions;
const saveDesign = (e: unknown, d: unknown, input: unknown) => save4(e, d, input, 3);
const { designSchema } = await import("@/lib/design/schema");
const { DEFAULT_BRAND_KIT } = await import("@/lib/design/brand");

const event = { id: "e1", slug: "amaya-dinuk", timezone: "Asia/Colombo", brandKit: null, languages: ["en"] };
const design = STARTER_TEMPLATES[0].design;
const doc = { version: 2, pages: [designSchema.parse(design)] };

beforeEach(() => {
  vi.clearAllMocks();
  requireEventAccess.mockResolvedValue({ event, role: "COHOST", userId: "u1" });
  storage.storageConfigured.mockReturnValue(true);
});

describe("chooseTemplate", () => {
  it("adds a new card design from an active template, in the brand kit, and opens it", async () => {
    requireEventAccess.mockResolvedValue({ event: { ...event, brandKit: { ...DEFAULT_BRAND_KIT, headingFont: "Great Vibes" } }, role: "COHOST", userId: "u1" });
    db.template.findFirst.mockResolvedValue({ id: "t1", name: "Royal Doors", design });
    db.design.create.mockResolvedValue({ id: "d9" });
    await expect(chooseTemplate("e1", "t1")).rejects.toThrow("REDIRECT /dashboard/events/e1/design?d=d9");
    expect(requireEventAccess).toHaveBeenCalledWith("e1", "COHOST");
    expect(db.template.findFirst.mock.calls[0][0].where).toEqual({ id: "t1", isActive: true });
    const { data } = db.design.create.mock.calls[0][0];
    expect(data).toMatchObject({ eventId: "e1", templateId: "t1", format: "card", design: { version: 2 } });
    expect(data.design.pages[0].palette).toEqual(DEFAULT_BRAND_KIT.palette);
    expect(updateTag).toHaveBeenCalledWith("event:e1");
    expect(db.event.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { cardDesignId: "d9" } }); // becomes the invitation
  });

  it("starts without the auspicious-time line for a church wedding, and with it for a Poruwa", async () => {
    db.template.findFirst.mockResolvedValue({ id: "t1", name: "Light the Lamp", design });
    db.design.create.mockResolvedValue({ id: "d9" });
    const lines = async (ceremony: string) => {
      requireEventAccess.mockResolvedValue({ event: { ...event, type: "WEDDING", ceremony }, role: "COHOST", userId: "u1" });
      await expect(chooseTemplate("e1", "t1")).rejects.toThrow("REDIRECT");
      return JSON.stringify(db.design.create.mock.lastCall![0].data.design);
    };
    expect(await lines("church")).not.toContain("{{nekath}}");
    expect(await lines("poruwa")).toContain("{{nekath}}");
  });

  it("rejects unknown or inactive templates", async () => {
    db.template.findFirst.mockResolvedValue(null);
    await expect(chooseTemplate("e1", "nope")).resolves.toEqual({ ok: false, error: "notFound" });
  });
});

describe("saveDesign", () => {
  beforeEach(() => {
    db.design.findFirst.mockResolvedValue({ id: "d1", format: "card" });
    db.design.updateMany.mockResolvedValue({ count: 1 });
    db.designVersion.findMany.mockResolvedValue([]);
  });

  it("saves within the event, accepts v1 pages, adds a version and warms the card render", async () => {
    db.designVersion.findFirst.mockResolvedValue(null);
    await expect(saveDesign("e1", "d1", design)).resolves.toMatchObject({ ok: true, data: { versions: [], revision: 4 } });
    expect(db.design.findFirst.mock.calls[0][0].where).toEqual({ id: "d1", eventId: "e1" });
    const { where, data } = db.design.updateMany.mock.calls[0][0];
    expect(where).toEqual({ id: "d1", revision: 3 });
    expect(data).toMatchObject({ design: { version: 2, pages: [{ width: 1080 }] }, revision: { increment: 1 } });
    expect(db.designVersion.create).toHaveBeenCalledOnce();
    expect(after).toHaveBeenCalledOnce();
    expect(updateTag).toHaveBeenCalledWith("event:e1");
  });

  it("folds saves within a minute into the latest version and keeps only 20", async () => {
    db.designVersion.findFirst.mockResolvedValue({ id: "v1", createdAt: new Date(Date.now() - 10_000) });
    db.designVersion.findMany.mockResolvedValueOnce([{ id: "old21" }]).mockResolvedValue([]);
    await saveDesign("e1", "d1", doc);
    expect(db.designVersion.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "v1" } }));
    expect(db.designVersion.create).not.toHaveBeenCalled();
    expect(db.designVersion.findMany.mock.calls[0][0]).toMatchObject({ where: { designId: "d1" }, skip: 20 });
    expect(db.designVersion.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ["old21"] } } });
  });

  it("doesn't touch the guest page for other formats, or designs of other events", async () => {
    db.design.findFirst.mockResolvedValueOnce({ id: "d2", format: "story" });
    db.designVersion.findFirst.mockResolvedValue(null);
    await saveDesign("e1", "d2", doc);
    expect(updateTag).not.toHaveBeenCalled();
    db.design.findFirst.mockResolvedValueOnce(null);
    await expect(saveDesign("e1", "someone-elses", doc)).resolves.toEqual({ ok: false, error: "notFound" });
  });

  it("rejects invalid designs, mixed page sizes and image URLs the renderer must not fetch", async () => {
    const bad = {
      ...design,
      elements: [{ id: "i", type: "image", src: "http://169.254.169.254/latest/meta-data", x: 0, y: 0, width: 1, height: 1 }],
    };
    await expect(saveDesign("e1", "d1", bad)).resolves.toMatchObject({ ok: false, error: "invalid" });
    await expect(saveDesign("e1", "d1", { ...design, palette: { ...design.palette, text: "red;}" } })).resolves.toMatchObject({ ok: false });
    await expect(saveDesign("e1", "d1", { version: 2, pages: [doc.pages[0], { ...doc.pages[0], height: 1080 }] })).resolves.toMatchObject({ ok: false });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuses to overwrite a design that changed since the editor loaded it", async () => {
    db.designVersion.findFirst.mockResolvedValue(null);
    db.design.updateMany.mockResolvedValue({ count: 0 });
    await expect(saveDesign("e1", "d1", doc)).resolves.toEqual({ ok: false, error: "conflict" });
    expect(db.designVersion.create).not.toHaveBeenCalled();
    expect(updateTag).not.toHaveBeenCalled();
    await expect(save4("e1", "d1", doc, "3")).resolves.toMatchObject({ ok: false, error: "invalid" });
  });

  it("requires COHOST", async () => {
    requireEventAccess.mockRejectedValue(new Error("NOT_FOUND"));
    await expect(saveDesign("e1", "d1", design)).rejects.toThrow("NOT_FOUND");
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("setCardDesign", () => {
  it("makes one of the event's cards the invitation", async () => {
    db.design.findFirst.mockResolvedValue({ id: "d2" });
    await expect(setCardDesign("e1", "d2")).resolves.toEqual({ ok: true, data: undefined });
    expect(db.design.findFirst.mock.calls[0][0].where).toEqual({ id: "d2", eventId: "e1", format: "card" });
    expect(db.event.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { cardDesignId: "d2" } });
    expect(updateTag).toHaveBeenCalledWith("event:e1");
  });

  it("ignores other formats and other events' designs", async () => {
    db.design.findFirst.mockResolvedValue(null);
    await expect(setCardDesign("e1", "story1")).resolves.toEqual({ ok: false, error: "notFound" });
    expect(db.event.update).not.toHaveBeenCalled();
  });
});

describe("adapt, restore, brand kit", () => {
  it("copies a design into another format and opens the copy", async () => {
    db.design.findFirst.mockResolvedValue({ id: "d1", templateId: "t1", name: "Classic", design: doc });
    db.design.create.mockResolvedValue({ id: "d2" });
    await expect(actions.adaptDesign("e1", "d1", "story")).rejects.toThrow("REDIRECT /dashboard/events/e1/design?d=d2");
    const { data } = db.design.create.mock.calls[0][0];
    expect(data).toMatchObject({ eventId: "e1", format: "story" });
    expect(data.design.pages[0]).toMatchObject({ width: 1080, height: 1920 });
    await expect(actions.adaptDesign("e1", "d1", "poster")).resolves.toMatchObject({ ok: false });
  });

  it("restores only versions of this event's designs", async () => {
    db.designVersion.findFirst.mockResolvedValue({ design: doc });
    await expect(actions.getVersion("e1", "d1", "v1")).resolves.toMatchObject({ ok: true, data: { doc: { version: 2 } } });
    expect(db.designVersion.findFirst.mock.calls[0][0].where).toEqual({ id: "v1", designId: "d1", parent: { eventId: "e1" } });
  });

  it("saves the brand kit and restyles the event's other designs", async () => {
    db.design.findMany.mockResolvedValue([{ id: "d2", design: doc }]);
    const kit = { ...DEFAULT_BRAND_KIT, bodyFont: "Montserrat" };
    await expect(actions.saveBrandKit("e1", kit, "d1")).resolves.toMatchObject({ ok: true });
    expect(db.design.findMany.mock.calls[0][0].where).toEqual({ eventId: "e1", id: { not: "d1" } });
    const [saveKit, restyle] = db.$transaction.mock.calls[0][0] as { data: Record<string, unknown> }[];
    expect(saveKit.data).toEqual({ brandKit: kit });
    expect((restyle.data.design as typeof doc).pages[0].palette).toEqual(kit.palette);
    await expect(actions.saveBrandKit("e1", { ...kit, headingFont: "Comic Sans" })).resolves.toMatchObject({ ok: false });
  });
});

describe("removeBackground", () => {
  it("is off unless the feature flag is on", async () => {
    await expect(actions.removeBackground("e1", "https://cdn.test/x.png")).resolves.toEqual({ ok: false, error: "featureOff" });
  });

  it("only sends our own uploads to the API and stores the cut-out", async () => {
    bgRemovalEnabled.mockReturnValue(true);
    process.env.REMOVE_BG_API_KEY = "test-key";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    await expect(actions.removeBackground("e1", "https://evil.test/x.png")).resolves.toEqual({ ok: false, error: "invalid" });
    expect(fetchMock).not.toHaveBeenCalled();

    const res = await actions.removeBackground("e1", "https://cdn.test/events/e1/media/a.png");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body))).toMatchObject({ image_url: "https://cdn.test/events/e1/media/a.png" });
    expect(storage.putObject.mock.calls[0][0]).toMatch(/^events\/e1\/media\/.+-cutout\.png$/);
    expect(res).toMatchObject({ ok: true, data: { url: expect.stringMatching(/^https:\/\/cdn\.test\/events\/e1\//) } });

    fetchMock.mockResolvedValue(new Response("nope", { status: 402 }));
    await expect(actions.removeBackground("e1", "https://cdn.test/events/e1/media/a.png")).resolves.toEqual({ ok: false, error: "bgRemovalFailed" });
    fetchMock.mockRestore();
    bgRemovalEnabled.mockReturnValue(false);
  });
});

describe("createUpload", () => {
  it("presigns an upload under the event's prefix and records the media", async () => {
    storage.presignUpload.mockResolvedValue("https://signed.test/put");
    const res = await createUpload("e1", { kind: "image", contentType: "image/png", size: 1234 });
    expect(res).toMatchObject({ ok: true, data: { uploadUrl: "https://signed.test/put" } });
    const [key, type, size] = storage.presignUpload.mock.calls[0];
    expect(key).toMatch(/^events\/e1\/media\/[0-9a-f-]{36}\.png$/);
    expect([type, size]).toEqual(["image/png", 1234]);
    expect(db.media.create.mock.calls[0][0].data).toMatchObject({ eventId: "e1", uploadedById: "u1", storageKey: key });
    expect(res.ok && res.data.url).toBe(`https://cdn.test/${key}`);
  });

  it("rejects other file types, oversized files and missing storage", async () => {
    await expect(createUpload("e1", { kind: "image", contentType: "image/svg+xml", size: 10 })).resolves.toMatchObject({ fieldErrors: { contentType: "imageType" } });
    await expect(createUpload("e1", { kind: "image", contentType: "image/png", size: 9 * 1024 * 1024 })).resolves.toMatchObject({ fieldErrors: { size: "fileTooLarge" } });
    // Audio only for kind "audio", with its own limit; an image type can't sneak in as audio.
    await expect(createUpload("e1", { kind: "audio", contentType: "image/png", size: 10 })).resolves.toMatchObject({ fieldErrors: { contentType: "audioType" } });
    await expect(createUpload("e1", { kind: "audio", contentType: "audio/mpeg", size: 11 * 1024 * 1024 })).resolves.toMatchObject({ fieldErrors: { size: "fileTooLarge" } });
    storage.storageConfigured.mockReturnValue(false);
    await expect(createUpload("e1", { kind: "image", contentType: "image/png", size: 10 })).resolves.toEqual({ ok: false, error: "storageUnavailable" });
    expect(storage.presignUpload).not.toHaveBeenCalled();
  });
});
