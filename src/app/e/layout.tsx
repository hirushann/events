import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { guestFontVariables } from "../fonts";
import "../globals.css";
import { appUrl } from "@/lib/app-url";

// Root layout for guest pages. Unlike the app's root it reads no cookies, so pages can be prerendered and
// cached (ISR). The guest's language comes from the URL and is set as `lang` on the page wrapper.
export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  robots: { index: false, follow: false }, // private invitations
};

export const viewport: Viewport = { themeColor: "#faf8f5" };

export default function GuestRootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning // inline scripts flag the envelope state on <html> before hydration
      className={`${guestFontVariables} h-full antialiased`}
      // Every variable the theme's font stacks name must exist here: one missing var() voids the whole
      // font-family and the page falls back to Times.
      style={{ "--font-sinhala": "system-ui", "--font-tamil": "system-ui", "--font-geist-sans": "system-ui", "--font-geist-mono": "ui-monospace" } as React.CSSProperties}
    >
      <body className="min-h-full bg-alabaster font-sans text-ink">{children}</body>
    </html>
  );
}
