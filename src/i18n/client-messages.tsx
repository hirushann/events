import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import { BASE_NAMESPACES, pickMessages } from "./pick";

/**
 * Gives the client components below it only the message namespaces they use (plus errors/languages), instead of
 * every string in the app. A nested provider replaces the outer one's messages, so list everything this subtree needs.
 */
export async function ClientMessages({ namespaces, children }: { namespaces: readonly string[]; children: ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  return (
    <NextIntlClientProvider locale={locale} messages={pickMessages(messages, [...BASE_NAMESPACES, ...namespaces])}>
      {children}
    </NextIntlClientProvider>
  );
}
