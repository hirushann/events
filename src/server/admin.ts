import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { requireUserId } from "./access";
import { db } from "./db";

/** Platform admins (manage the shared WhatsApp/SMS accounts and approve credit top-ups): PLATFORM_ADMIN_EMAILS. */
const adminEmails = () => (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

/** Is this address on the admin list? Such accounts can't be disabled from the admin area. */
export const isAdminEmail = (email: string) => adminEmails().includes(email.toLowerCase());

export const isPlatformAdmin = cache(async () => {
  const userId = await requireUserId();
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, emailVerified: true } });
  // Only a verified address counts (a password reset or a sign-in link verifies it): anyone can register with,
  // or switch their profile to, an admin address nobody has claimed yet.
  return !!user?.emailVerified && isAdminEmail(user.email);
});

/** 404 for everyone else, so the admin area isn't discoverable. */
export async function requirePlatformAdmin() {
  if (!(await isPlatformAdmin())) notFound();
  return requireUserId();
}
