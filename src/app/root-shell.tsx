import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ClientMessages } from "@/i18n/client-messages";
import { fontVariables } from "./fonts";
import "./globals.css";

// Root <html> for the marketing site and the host app, which take the locale from a cookie.
// The guest pages (/e) have their own static root layout in src/app/e/layout.tsx.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  const name = t("name");
  const description = t("description");
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
    title: { default: name, template: `%s · ${name}` },
    description,
    applicationName: name,
    // Image: src/app/(marketing)/opengraph-image.png (placeholder).
    openGraph: { type: "website", siteName: name, title: name, description },
    twitter: { card: "summary_large_image", title: name, description },
  };
}

export async function RootShell({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the template preview's live card marks <html> before hydration, as guest pages do.
    <html lang={await getLocale()} className={`${fontVariables} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        {/* Only shared namespaces here; pages add their own with <ClientMessages>. */}
        <ClientMessages namespaces={[]}>{children}</ClientMessages>
      </body>
    </html>
  );
}
