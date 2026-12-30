import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { systemFontStyle } from "../brand-fonts";
import { guestFontVariables } from "./fonts";
import "../globals.css";
import "./themes.css";
import { getTranslations } from "next-intl/server";
import { appUrl } from "@/lib/app-url";
import { ErrorTextProvider, type ErrorTexts } from "./error-text";

// Root layout for guest pages. Unlike the app's root it reads no cookies, so pages can be prerendered and
// cached (ISR). The guest's language comes from the URL and is set as `lang` on the page wrapper.
export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  robots: { index: false, follow: false }, // private invitations
};

export const viewport: Viewport = { themeColor: BRAND.guest };

export default async function GuestRootLayout({ children }: { children: ReactNode }) {
  // Explicit locales keep this static: the error page picks the guest's language from the URL.
  const texts: ErrorTexts = {};
  for (const locale of ["en", "si", "ta"]) {
    const t = await getTranslations({ locale, namespace: "guest.errorPage" });
    texts[locale] = { title: t("title"), body: t("body"), retry: t("retry") };
  }
  return (
    <html
      lang="en"
      data-guest="" // the quiet version of the brand (globals.css)
      suppressHydrationWarning // inline scripts flag the envelope state on <html> before hydration
      className={`${guestFontVariables} h-full antialiased`}
      style={systemFontStyle}
    >
      <body className="min-h-full bg-background font-sans text-foreground">
        <ErrorTextProvider texts={texts}>{children}</ErrorTextProvider>
      </body>
    </html>
  );
}
