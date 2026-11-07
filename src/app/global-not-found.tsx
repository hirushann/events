import type { Metadata } from "next";
import Link from "next/link";
import { fontVariables } from "./fonts";
import "./globals.css";

// Multiple root layouts ((marketing), (app), e) means no shared layout for unmatched URLs.
export const metadata: Metadata = { title: "404" };

export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${fontVariables} h-full antialiased`}>
      <body className="flex min-h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="text-2xl font-semibold">404</h1>
        <p className="text-muted-foreground">This page could not be found.</p>
        <Link href="/" className="underline">Home</Link>
      </body>
    </html>
  );
}
