"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Shows its children on every event tab except Overview (which has the full getting-started card). */
export function OffOverview({ eventId, children }: { eventId: string; children: ReactNode }) {
  return usePathname() === `/dashboard/events/${eventId}` ? null : children;
}
