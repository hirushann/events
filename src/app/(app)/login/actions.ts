"use server";

import { AuthError } from "next-auth";
import { z } from "zod";
import { safeRedirect } from "@/lib/safe-redirect";
import { signIn } from "@/server/auth";

export type LoginResult = { ok: true } | { ok: false; error: "invalidEmail" | "error" } | null;

export async function signInWithEmail(_prev: LoginResult, formData: FormData): Promise<LoginResult> {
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
  await signIn("google", { redirectTo: safeRedirect(formData.get("callbackUrl")) });
}
