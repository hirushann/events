"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { changePasswordSchema, deleteAccountSchema, profileSchema } from "@/lib/auth-schemas";
import { formText as text, zodFieldErrors as fieldErrors, type FormResult } from "@/lib/form-data";
import { requireUserId } from "@/server/access";
import { deleteAccount as deleteAccountRecords } from "@/server/account";
import { signIn, signOut } from "@/server/auth";
import { db } from "@/server/db";
import { eventTag } from "@/server/guest";
import { rateLimit } from "@/server/rate-limit";
import { checkUserPassword, hashUserPassword } from "@/server/user-password";

// Account settings. Error keys are under login.errors.*.

/** Checks the current password, rate-limited per account so a stolen session can't guess it. */
async function currentPasswordOk(userId: string, password: string) {
  if (!rateLimit(`account:pw:${userId}`, 10, 10 * 60_000)) return "rateLimited" as const;
  const user = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  return (await checkUserPassword(password, user?.passwordHash)) ? null : ("currentPasswordWrong" as const);
}

export async function updateProfile(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const values = { name: text(formData, "name"), email: text(formData, "email") };
  const parsed = profileSchema.safeParse({ ...values, currentPassword: text(formData, "currentPassword") });
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error), values };
  const { name, email, currentPassword } = parsed.data;

  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  const emailChanged = email !== user.email;
  if (emailChanged) {
    // Changing the address changes where reset links go, so it needs the password.
    if (!currentPassword) return { ok: false, error: "invalid", fieldErrors: { currentPassword: "currentPasswordRequired" }, values };
    const wrong = await currentPasswordOk(userId, currentPassword);
    if (wrong === "rateLimited") return { ok: false, error: wrong, values };
    if (wrong) return { ok: false, error: "invalid", fieldErrors: { currentPassword: wrong }, values };
    if (await db.user.findUnique({ where: { email }, select: { id: true } })) return { ok: false, error: "invalid", fieldErrors: { email: "emailTaken" }, values };
  }
  try {
    await db.user.update({ where: { id: userId }, data: { name, ...(emailChanged && { email, emailVerified: null }) } });
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") return { ok: false, error: "invalid", fieldErrors: { email: "emailTaken" }, values };
    throw e;
  }
  return { ok: true, values: { name, email } }; // React resets the form after an action; these become its new values
}

export async function changePassword(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: text(formData, "currentPassword"),
    password: text(formData, "password"),
    confirm: text(formData, "confirm"),
  });
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error) };
  const wrong = await currentPasswordOk(userId, parsed.data.currentPassword);
  if (wrong === "rateLimited") return { ok: false, error: wrong };
  if (wrong) return { ok: false, error: "invalid", fieldErrors: { currentPassword: wrong } };
  const { email } = await db.user.update({
    where: { id: userId },
    data: { passwordHash: await hashUserPassword(parsed.data.password), sessionVersion: { increment: 1 } },
    select: { email: true },
  });
  // The new version signs out every other device; re-issue this device's session so the host stays signed in.
  await signIn("credentials", { email, password: parsed.data.password, redirect: false });
  // Not a plain result: Next would redraw this page within the same request, where auth() still reads the old cookie,
  // and send the host to /login. A redirect loads it with the new session.
  redirect("/dashboard/settings?flash=passwordChanged");
}

export async function deleteAccount(_prev: FormResult, formData: FormData): Promise<FormResult> {
  const userId = await requireUserId();
  const parsed = deleteAccountSchema.safeParse({ confirm: text(formData, "confirm").trim() });
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error) };
  for (const eventId of await deleteAccountRecords(userId)) updateTag(eventTag(eventId));
  await signOut({ redirectTo: "/" });
  return { ok: true };
}
