import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { prototypeMode } from "@/lib/flags";
import { isLocale, LOCALE_COOKIE, resolveLocale } from "./config";

export default getRequestConfig(async ({ locale: explicit }) => {
  // An explicit locale (getTranslations({ locale })) skips cookies/headers, so guest pages stay static.
  // Prototype mode: the host side (everything without an explicit locale) is English-only; guest pages keep si/ta.
  const locale = isLocale(explicit)
    ? explicit
    : prototypeMode()
      ? "en"
      : resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value, (await headers()).get("accept-language"));
  return {
    locale,
    messages: (await import(`./messages/${locale}.json`)).default,
  };
});
