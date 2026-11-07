import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { prototypeMode } from "@/lib/flags";
import { storageConfigured } from "./storage";

// Prototype-mode stand-in for R2: uploads are written to .uploads/ and served at /uploads/<key>. The browser flow
// is the same as with R2 (createUpload → PUT to a signed URL → use the returned path).

const DIR = path.join(process.cwd(), ".uploads");
// Only the keys createUpload makes: events/<eventId>/media/<uuid>.<ext> (no "..", no other folders).
const KEY = /^events\/[A-Za-z0-9_-]{1,40}\/media\/[0-9a-f-]{36}\.(jpg|png|webp|mp3|m4a)$/;
export const LOCAL_TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", mp3: "audio/mpeg", m4a: "audio/mp4" };
const TTL_MS = 5 * 60_000;

/** Local uploads are used only in prototype mode and only when R2 isn't configured. */
export const localUploadsEnabled = () => prototypeMode() && !storageConfigured();
/** Uploads work: R2, or the local folder. */
export const uploadsAvailable = () => storageConfigured() || localUploadsEnabled();

export const isLocalKey = (key: string) => KEY.test(key);
export const localPath = (key: string) => `/uploads/${key}`;

function sign(fields: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`local-upload:${fields}`).digest("base64url");
}

/** Same-origin upload URL, valid 5 minutes, bound to the key, content type and exact size. */
export function signLocalUpload(key: string, contentType: string, size: number, now = Date.now()) {
  const exp = String(now + TTL_MS);
  const q = new URLSearchParams({ key, type: contentType, size: String(size), exp, sig: sign([key, contentType, size, exp].join("|")) });
  return `/api/uploads?${q}`;
}

/** Checks a signed upload URL's query; returns what may be written, or null. */
export function verifyLocalUpload(q: URLSearchParams, now = Date.now()) {
  const [key, type, size, exp, sig] = ["key", "type", "size", "exp", "sig"].map((k) => q.get(k) ?? "");
  if (!isLocalKey(key) || Number(exp) < now) return null;
  const expected = sign([key, type, size, exp].join("|"));
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (LOCAL_TYPES[key.split(".").pop()!] !== type) return null;
  return { key, type, size: Number(size) };
}

export async function writeLocal(key: string, bytes: Uint8Array) {
  if (!isLocalKey(key)) throw new Error("bad key");
  const file = path.join(DIR, key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
}

export async function readLocal(key: string) {
  if (!isLocalKey(key)) return null;
  return readFile(path.join(DIR, key)).catch(() => null);
}
