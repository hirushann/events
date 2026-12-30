import { RootShell } from "../root-shell";

import type { Viewport } from "next";

export { generateMetadata } from "../root-shell";

// The browser bar takes the app canvas (--background in [data-app]).
export const viewport: Viewport = { themeColor: "#f8f6f7" };

// The locale comes from a cookie, so every page is request-bound; allow the root to block.
export const instant = false;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RootShell app>{children}</RootShell>;
}
