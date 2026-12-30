import { RootShell } from "../root-shell";

export { generateMetadata, viewport } from "../root-shell";

// The locale comes from a cookie, so every page is request-bound; allow the root to block.
export const instant = false;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RootShell>{children}</RootShell>;
}
