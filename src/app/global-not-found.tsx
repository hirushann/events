import type { Metadata } from "next";
import { NotFoundCard } from "@/components/not-found-card";
import { brandFontVariables, systemFontStyle } from "./brand-fonts";
import "./globals.css";

// Multiple root layouts ((marketing), (app), e) means no shared layout for unmatched URLs.
export const metadata: Metadata = { title: "404" };

export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${brandFontVariables} h-full antialiased`} style={systemFontStyle}>
      <body className="flex min-h-full flex-col items-center justify-center bg-background p-6">
        {/* An explicit locale keeps this page static: without one, next-intl would read the locale cookie. */}
        <NotFoundCard locale="en" />
      </body>
    </html>
  );
}
