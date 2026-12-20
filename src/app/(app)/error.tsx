"use client";

import { ErrorPage } from "@/components/error-page";

// A page that breaks shows a branded "try again" page instead of Next's blank "Application error".
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorPage reset={reset} />;
}
