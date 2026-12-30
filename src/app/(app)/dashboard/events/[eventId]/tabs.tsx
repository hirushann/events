"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const TABS = ["overview", "design", "guestPage", "share", "guests", "rsvps", "seating", "messages", "settings"] as const;
const PATHS: Record<(typeof TABS)[number], string> = {
  overview: "",
  design: "/design",
  guestPage: "/guest-page",
  share: "/share",
  guests: "/guests",
  rsvps: "/rsvps",
  seating: "/seating",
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
  const nav = useRef<HTMLElement>(null);
  // On phones the tab row scrolls sideways: keep the current tab in view.
  useEffect(() => {
    // Scroll only the tab row (scrollIntoView would also move the page sideways).
    const row = nav.current;
    const tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [pathname]);

  return (
    <nav
      ref={nav}
      aria-label={tEvent("sections")}
      className="sticky top-0 z-10 -mx-4 overflow-x-auto border-b bg-background/90 px-4 backdrop-blur-lg [scrollbar-width:none] md:static md:mx-0 md:bg-transparent md:px-0 md:backdrop-blur-none"
    >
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
                  "-mb-px block rounded-t-lg border-b-2 px-3 py-2.5 text-base font-medium whitespace-nowrap outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:border-input hover:text-foreground",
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
