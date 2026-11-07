import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { requireUserId } from "./access";
import { db } from "./db";

/** Platform admins (manage the shared WhatsApp/SMS accounts and approve credit top-ups): PLATFORM_ADMIN_EMAILS. */
const adminEmails = () => (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

export const isPlatformAdmin = cache(async () => {
  const userId = await requireUserId();
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
  return !!user && adminEmails().includes(user.email.toLowerCase());
});

/** 404 for everyone else, so the admin area isn't discoverable. */
export async function requirePlatformAdmin() {
  if (!(await isPlatformAdmin())) notFound();
  return requireUserId();
}
