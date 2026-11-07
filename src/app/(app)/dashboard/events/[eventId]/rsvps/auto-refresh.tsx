"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// shortcut: polls the server component every N seconds (only while the tab is visible); move to push (SSE/realtime) if hosts need instant updates.
export function AutoRefresh({ seconds, label }: { seconds: number; label: string }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return (
    <p className="flex items-center gap-2 text-xs text-muted-foreground">
      <span aria-hidden className="size-2 animate-pulse rounded-full bg-emerald-500 motion-reduce:animate-none" />
      {label}
    </p>
  );
}
