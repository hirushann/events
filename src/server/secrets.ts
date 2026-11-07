import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Channel credentials at rest: AES-256-GCM with a key derived from CREDENTIALS_KEY (or AUTH_SECRET).
// Rotating that secret makes stored credentials unreadable: re-enter them in the admin settings.

function key() {
  const secret = process.env.CREDENTIALS_KEY || process.env.AUTH_SECRET;
  if (!secret) throw new Error("CREDENTIALS_KEY or AUTH_SECRET must be set");
  return createHash("sha256").update(`channel-credentials:${secret}`).digest();
}

export function encryptJson(value: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptJson<T>(text: string): T | null {
  const [v, iv, tag, data] = text.split(".");
  if (v !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}
