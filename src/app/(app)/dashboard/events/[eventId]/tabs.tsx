"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const TABS = ["overview", "design", "guestPage", "share", "guests", "rsvps", "messages", "settings"] as const;
const PATHS: Record<(typeof TABS)[number], string> = {
  overview: "",
  design: "/design",
  guestPage: "/guest-page",
  share: "/share",
  guests: "/guests",
  rsvps: "/rsvps",
  messages: "/messages",
  settings: "/settings",
};

export function EventTabs({ eventId, canManage, messaging }: { eventId: string; canManage: boolean; messaging: boolean }) {
  const t = useTranslations("event.tabs");
  const tEvent = useTranslations("event");
  const pathname = usePathname();
  const base = `/dashboard/events/${eventId}`;
  // Settings and the guest page editor need COHOST; helpers would only get a 404 there.
  const tabs = (canManage ? TABS : TABS.filter((tab) => tab !== "settings" && tab !== "guestPage")).filter((tab) => messaging || tab !== "messages");

  return (
    <nav aria-label={tEvent("sections")} className="-mx-4 overflow-x-auto border-b px-4 md:mx-0 md:px-0">
      <ul className="flex gap-1">
        {tabs.map((tab) => {
          const href = base + PATHS[tab];
          const active = tab === "overview" ? pathname === href : pathname.startsWith(href);
          return (
            <li key={tab}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px block border-b-2 px-3 py-2.5 text-sm whitespace-nowrap",
                  active ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t(tab)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
