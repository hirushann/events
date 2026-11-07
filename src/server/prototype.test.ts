import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { imageSrcSchema } from "@/lib/design/schema";
import { guestPageSchema, DEFAULT_GUEST_PAGE } from "@/lib/guest-page";

vi.mock("server-only", () => ({}));
const storageConfigured = vi.fn(() => false);
vi.mock("./storage", () => ({ storageConfigured }));

process.env.AUTH_SECRET = "test-secret";
const tmp = await mkdtemp(path.join(os.tmpdir(), "uploads-test-"));
const cwd = vi.spyOn(process, "cwd").mockReturnValue(tmp);
const uploads = await import("./local-uploads");
cwd.mockRestore();
afterAll(() => rm(tmp, { recursive: true, force: true }));

const KEY = "events/cmevent123/media/3f2c1a9e-8b7d-4c6e-9f0a-1b2c3d4e5f60.png";

beforeEach(() => {
  process.env.PROTOTYPE_MODE = "true";
  storageConfigured.mockReturnValue(false);
});

describe("local uploads (prototype mode)", () => {
  it("are used only in prototype mode without R2", () => {
    expect(uploads.localUploadsEnabled()).toBe(true);
    storageConfigured.mockReturnValue(true);
    expect(uploads.localUploadsEnabled()).toBe(false);
    expect(uploads.uploadsAvailable()).toBe(true);
    storageConfigured.mockReturnValue(false);
    process.env.PROTOTYPE_MODE = "false";
    expect(uploads.uploadsAvailable()).toBe(false);
  });

  it("sign the key, type and size, and expire", () => {
    const url = new URL(uploads.signLocalUpload(KEY, "image/png", 1234, 1_000), "http://x");
    expect(uploads.verifyLocalUpload(url.searchParams, 2_000)).toEqual({ key: KEY, type: "image/png", size: 1234 });
    expect(uploads.verifyLocalUpload(url.searchParams, 1_000 + 5 * 60_000 + 1)).toBeNull(); // expired
    const tampered = new URLSearchParams(url.searchParams);
    tampered.set("size", "999999");
    expect(uploads.verifyLocalUpload(tampered, 2_000)).toBeNull();
    const wrongType = new URL(uploads.signLocalUpload(KEY, "audio/mpeg", 10, 1_000), "http://x");
    expect(uploads.verifyLocalUpload(wrongType.searchParams, 2_000)).toBeNull(); // .png must be image/png
  });

  it("only accept upload keys (no traversal) and round-trip files", async () => {
    for (const bad of ["../.env.local", "events/x/media/../../secret.png", "events/x/other/3f2c1a9e-8b7d-4c6e-9f0a-1b2c3d4e5f60.png"]) {
      expect(uploads.isLocalKey(bad)).toBe(false);
    }
    await uploads.writeLocal(KEY, new Uint8Array([1, 2, 3]));
    expect([...((await uploads.readLocal(KEY)) ?? [])]).toEqual([1, 2, 3]);
    expect(await uploads.readLocal("../package.json")).toBeNull();
  });

  it("paths are valid design images and guest page music", () => {
    expect(imageSrcSchema.safeParse(`/uploads/${KEY}`).success).toBe(true);
    expect(imageSrcSchema.safeParse("/uploads/../etc/passwd").success).toBe(false);
    const music = `/uploads/${KEY.replace(".png", ".mp3")}`;
    expect(guestPageSchema.safeParse({ ...DEFAULT_GUEST_PAGE, musicUrl: music }).success).toBe(true);
  });
});
