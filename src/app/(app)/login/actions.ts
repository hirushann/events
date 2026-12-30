"use server";

import { planFromParam } from "@/lib/plans";
import { AuthError, CredentialsSignin } from "next-auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { credentialsSchema, forgotPasswordSchema, registerSchema, resetPasswordSchema } from "@/lib/auth-schemas";
import { formText as text, zodFieldErrors as fieldErrors, type FormResult } from "@/lib/form-data";
import { safeRedirect } from "@/lib/safe-redirect";
import { signupSource } from "@/lib/signup-source";
import { createPasswordReset, resetPassword } from "@/server/account";
import { emailLinkEnabled, googleEnabled, signIn } from "@/server/auth";
import { db } from "@/server/db";
import { sendEmail, simpleHtml } from "@/server/email";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { hashUserPassword } from "@/server/user-password";
import { appUrl } from "@/lib/app-url";
import { getSettings } from "@/server/settings";
import { reportError } from "@/server/error-log";

// Errors are keys under login.errors.*; fieldErrors map a field name to such a key.
export type AuthFormResult = FormResult;

/** Signs in with the Credentials provider; maps Auth.js errors to our messages (redirects on success). */
async function credentialsSignIn(email: string, password: string, callbackUrl: unknown): Promise<AuthFormResult> {
  try {
    await signIn("credentials", { email, password, redirectTo: safeRedirect(callbackUrl) });
  } catch (err) {
    if (err instanceof CredentialsSignin) {
      return { ok: false, error: err.code === "rate_limited" ? "rateLimited" : err.code === "account_disabled" ? "accountDisabled" : "invalidCredentials", values: { email } };
    }
    if (err instanceof AuthError) return { ok: false, error: "error", values: { email } };
    throw err; // Next's redirect after a successful sign-in
  }
  return { ok: true };
}

export async function signInWithPassword(_prev: AuthFormResult, formData: FormData): Promise<AuthFormResult> {
  const parsed = credentialsSchema.safeParse({ email: text(formData, "email"), password: text(formData, "password") });
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error), values: { email: text(formData, "email") } };
  return credentialsSignIn(parsed.data.email, parsed.data.password, formData.get("callbackUrl"));
}

export async function register(_prev: AuthFormResult, formData: FormData): Promise<AuthFormResult> {
  const values = { name: text(formData, "name"), email: text(formData, "email") };
  const parsed = registerSchema.safeParse({ ...values, password: text(formData, "password"), confirm: text(formData, "confirm") });
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error), values };
  if (!rateLimit(`register:${await clientIp()}`, 10, 60 * 60_000)) return { ok: false, error: "rateLimited", values };

  if (!(await getSettings()).signupsOpen) return { ok: false, error: "signupsClosed", values }; // Admin → Site

  const { name, email, password } = parsed.data;
  // An address used before (magic link, Google, seed) can't be claimed by setting a password here.
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    return { ok: false, error: "invalid", fieldErrors: { email: "emailTaken" }, values };
  }
  try {
    // The plan chosen on the pricing page, if any: preselected when they later pay for an event.
    // signupSource: the link that brought them here (a guest page's "Create your own invitation").
    await db.user.create({ data: { name, email, passwordHash: await hashUserPassword(password), intendedPlan: planFromParam(formData.get("plan")), signupSource: signupSource(formData.get("ref")) } });
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") return { ok: false, error: "invalid", fieldErrors: { email: "emailTaken" }, values };
    throw e;
  }
  return credentialsSignIn(email, password, formData.get("callbackUrl"));
}

// ─── Forgot password ───


/** Emails a reset link if the account exists. Always answers the same way so it doesn't reveal which emails have accounts. */
export async function requestPasswordReset(_prev: AuthFormResult, formData: FormData): Promise<AuthFormResult> {
  const values = { email: text(formData, "email") };
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "invalid", fieldErrors: fieldErrors(parsed.error), values };
  const { email } = parsed.data;
  if (!rateLimit(`reset:email:${email}`, 5, 60 * 60_000) || !rateLimit(`reset:ip:${await clientIp()}`, 20, 60 * 60_000)) {
    return { ok: false, error: "rateLimited", values };
  }
  const reset = await createPasswordReset(email);
  if (reset) {
    const t = await getTranslations("login.resetEmail");
    const app = (await getTranslations("app"))("name");
    const link = `${appUrl()}/reset-password?token=${reset.token}`;
    const lines = [t("body", { app }), t("ignore")];
    try {
      // Without RESEND_API_KEY (dev, EMAIL_LOG_ONLY) sendEmail prints the email, link included, to the server log.
      await sendEmail({
        to: reset.email,
        subject: t("subject", { app }),
        text: `${lines[0]}\n\n${link}\n\n${lines[1]}`,
        html: simpleHtml("en", lines, { label: t("button"), href: link }),
      });
    } catch (e) {
      await reportError("password reset email failed", e); // same answer to the visitor either way
    }
  }
  return { ok: true };
}

export async function resetPasswordWithToken(_prev: AuthFormResult, formData: FormData): Promise<AuthFormResult> {
  const parsed = resetPasswordSchema.safeParse({ token: text(formData, "token"), password: text(formData, "password"), confirm: text(formData, "confirm") });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    return errors.token ? { ok: false, error: "resetInvalid" } : { ok: false, error: "invalid", fieldErrors: errors };
  }
  if (!rateLimit(`reset:ip:${await clientIp()}`, 20, 60 * 60_000)) return { ok: false, error: "rateLimited" };
  if (!(await resetPassword(parsed.data.token, parsed.data.password))) return { ok: false, error: "resetInvalid" };
  redirect("/login?reset=1");
}

// ─── Optional methods (AUTH_EMAIL_LINK_ENABLED / AUTH_GOOGLE_ENABLED) ───

export async function signInWithEmail(_prev: AuthFormResult, formData: FormData): Promise<AuthFormResult> {
  if (!emailLinkEnabled()) return { ok: false, error: "error" };
  const email = z.email().safeParse(formData.get("email"));
  if (!email.success) return { ok: false, error: "invalidEmail" };
  try {
    // Redirects to /login?sent=1 on success (Next's redirect, not an error).
    await signIn("resend", { email: email.data, redirectTo: safeRedirect(formData.get("callbackUrl")) });
  } catch (err) {
    if (err instanceof AuthError) return { ok: false, error: "error" };
    throw err;
  }
  return { ok: true };
}

export async function signInWithGoogle(formData: FormData) {
  if (!googleEnabled()) return;
  await signIn("google", { redirectTo: safeRedirect(formData.get("callbackUrl")) });
}
