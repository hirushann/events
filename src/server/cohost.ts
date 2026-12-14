import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Co-host invitations are links the owner hands over themselves (WhatsApp, in person). The link is signed and
// expires; nothing is stored until the person who opens it, signed in, accepts. Sending a link, not typing an
// email address, means access never depends on who registered which address.
export const COHOST_INVITE_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

function sign(eventId: string, expires: number) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`cohost:${eventId}:${expires}`).digest("base64url").slice(0, 32);
}

/** `<expiry>.<signature>` for one event, valid for COHOST_INVITE_DAYS. */
export function cohostInviteKey(eventId: string, now = Date.now()) {
  const expires = now + COHOST_INVITE_DAYS * DAY;
  return `${expires.toString(36)}.${sign(eventId, expires)}`;
}

export function validCohostInvite(eventId: string, key: unknown, now = Date.now()): boolean {
  if (typeof key !== "string" || key.length > 80) return false;
  const [exp, sig] = key.split(".");
  const expires = parseInt(exp ?? "", 36);
  if (!sig || !Number.isFinite(expires) || expires < now) return false;
  const expected = sign(eventId, expires);
  return sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}
