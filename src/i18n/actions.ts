"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { LOCALE_COOKIE, locales } from "./config";

export async function setLocale(
  locale: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = z.enum(locales).safeParse(locale);
  if (!parsed.success) return { ok: false, error: "invalid_locale" };
  (await cookies()).set(LOCALE_COOKIE, parsed.data, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  return { ok: true };
}
