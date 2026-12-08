import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { guestFontVariables } from "../fonts";
import "../globals.css";

// Root layout for guest pages. Unlike the app's root it reads no cookies, so pages can be prerendered and
// cached (ISR). The guest's language comes from the URL and is set as `lang` on the page wrapper.
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  robots: { index: false, follow: false }, // private invitations
};

export const viewport: Viewport = { themeColor: "#f7f1e8" };

export default function GuestRootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning // inline scripts flag the envelope state on <html> before hydration
      className={`${guestFontVariables} h-full antialiased`}
      style={{ "--font-sinhala": "system-ui", "--font-tamil": "system-ui" } as React.CSSProperties}
    >
      <body className="min-h-full bg-[#f7f1e8] text-[#2f2a24]">{children}</body>
    </html>
  );
}
