import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ClientMessages } from "@/i18n/client-messages";
import { fontVariables } from "./fonts";
import "./globals.css";
import { appUrl } from "@/lib/app-url";
import { BRAND } from "@/lib/brand";

// Root <html> for the marketing site and the host app, which take the locale from a cookie.
// The guest pages (/e) have their own static root layout in src/app/e/layout.tsx.

export const viewport: Viewport = { themeColor: BRAND.rice };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  const name = t("name");
  const description = t("description");
  return {
    metadataBase: new URL(appUrl()),
    title: { default: name, template: `%s · ${name}` },
    description,
    applicationName: name,
    // Image: src/app/(marketing)/opengraph-image.png.
    openGraph: { type: "website", siteName: name, title: name, description },
    twitter: { card: "summary_large_image", title: name, description },
  };
}

/** `app` marks the host app and sign-in pages, which take the neutral, denser version of the theme ([data-app] in globals.css). */
export async function RootShell({ children, app }: { children: ReactNode; app?: boolean }) {
  return (
    // suppressHydrationWarning: the template preview's live card marks <html> before hydration, as guest pages do.
    <html lang={await getLocale()} data-app={app ? "" : undefined} className={`${fontVariables} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        {/* Only shared namespaces here; pages add their own with <ClientMessages>. */}
        <ClientMessages namespaces={[]}>{children}</ClientMessages>
      </body>
    </html>
  );
}
