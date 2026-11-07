import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { fontVariables } from "./fonts";
import "./globals.css";

// Root <html> for the marketing site and the host app, which take the locale from a cookie.
// The guest pages (/e) have their own static root layout in src/app/e/layout.tsx.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return { title: t("name"), description: t("description") };
}

export async function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang={await getLocale()} className={`${fontVariables} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
