import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Co-host invitations are links the owner hands over themselves (WhatsApp, in person). The link is signed and
// expires; nothing is stored until the person who opens it, signed in, accepts. The signature covers the event's
// inviteVersion, so bumping it (removeMember does) cancels every link handed out before. Sending a link, not typing an
// email address, means access never depends on who registered which address.
export const COHOST_INVITE_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

/** What a link is signed for: the event and its current invite version. */
export type InviteEvent = { id: string; inviteVersion: number };

function sign(event: InviteEvent, expires: number) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`cohost:${event.id}:${event.inviteVersion}:${expires}`).digest("base64url").slice(0, 32);
}

/** `<expiry>.<signature>` for one event, valid for COHOST_INVITE_DAYS. */
export function cohostInviteKey(event: InviteEvent, now = Date.now()) {
  const expires = now + COHOST_INVITE_DAYS * DAY;
  return `${expires.toString(36)}.${sign(event, expires)}`;
}

export function validCohostInvite(event: InviteEvent, key: unknown, now = Date.now()): boolean {
  if (typeof key !== "string" || key.length > 80) return false;
  const [exp, sig] = key.split(".");
  const expires = parseInt(exp ?? "", 36);
  if (!sig || !Number.isFinite(expires) || expires < now) return false;
  const expected = sign(event, expires);
  return sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}
