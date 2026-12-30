import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { softDeletedEvent } from "./events";
import { hashUserPassword } from "./user-password";

// Host account changes that aren't sign-in itself: password reset tokens and account deletion.

// Reset tokens reuse Auth.js's VerificationToken table. Only a SHA-256 of the token is stored, so a database leak
// doesn't hand out working links; the raw token only travels in the email.
const RESET_PREFIX = "password-reset:";
export const RESET_TTL_MS = 60 * 60_000; // login.resetSent and login.resetEmail.body say "one hour"
const sha256 = (raw: string) => createHash("sha256").update(raw).digest("hex");

/** A fresh reset token for the account with this email (older ones stop working), or null if there's no account. */
export async function createPasswordReset(email: string, now = new Date()) {
  const user = await db.user.findFirst({ where: { email, deletedAt: null }, select: { id: true, email: true } });
  if (!user) return null;
  const token = randomBytes(32).toString("base64url");
  const identifier = RESET_PREFIX + user.id;
  // Not one transaction: MySQL would hold the delete's gap lock until the insert, and two people asking at the same
  // moment deadlock on it. If the insert fails, the old link is gone and the host asks again.
  await db.verificationToken.deleteMany({ where: { identifier } });
  await db.verificationToken.create({ data: { identifier, token: sha256(token), expires: new Date(now.getTime() + RESET_TTL_MS) } });
  return { email: user.email, token };
}

async function findReset(token: string, now: Date) {
  const row = await db.verificationToken.findFirst({ where: { token: sha256(token), identifier: { startsWith: RESET_PREFIX } } });
  return row && row.expires > now ? row : null;
}

/** For the reset page: show the form, or say the link is no good. */
export const resetTokenValid = async (token: string, now = new Date()) => !!(await findReset(token, now));

/** Sets the new password if the token is valid and unused; the token is spent either way once found. */
export async function resetPassword(token: string, password: string, now = new Date()) {
  const row = await findReset(token, now);
  if (!row) return false;
  // Deleting first makes the link single-use even if two requests race.
  const { count } = await db.verificationToken.deleteMany({ where: { identifier: row.identifier, token: row.token } });
  if (!count) return false;
  const userId = row.identifier.slice(RESET_PREFIX.length);
  const updated = await db.user.updateMany({ where: { id: userId, deletedAt: null }, data: {
      passwordHash: await hashUserPassword(password),
      sessionVersion: { increment: 1 }, // signs out every device, including whoever reset could be locking out
      emailVerified: now, // the link went to this address, so the owner of the inbox set this password
    },
  });
  return updated.count === 1;
}

/**
 * Deletes a host account: events they own are soft-deleted (guest links stop working), memberships and sign-in
 * methods removed, and the user row anonymised rather than deleted because Payment rows must outlive it.
 * Returns the soft-deleted event ids so the caller can expire their guest-page cache.
 */
export async function deleteAccount(userId: string, now = new Date()) {
  const owned = await db.event.findMany({
    where: { deletedAt: null, members: { some: { userId, role: "OWNER" } } },
    select: { id: true, slug: true },
  });
  await db.$transaction([
    ...owned.map((event) => db.event.update({ where: { id: event.id }, data: softDeletedEvent(event) })),
    db.eventMember.deleteMany({ where: { userId } }),
    db.account.deleteMany({ where: { userId } }),
    db.session.deleteMany({ where: { userId } }),
    db.verificationToken.deleteMany({ where: { identifier: RESET_PREFIX + userId } }),
    db.user.update({
      where: { id: userId },
      // The address is freed so the person can sign up again later.
      data: { deletedAt: now, email: `deleted-${userId}@deleted.invalid`, name: null, image: null, passwordHash: null, emailVerified: null },
    }),
  ]);
  return owned.map((event) => event.id);
}
