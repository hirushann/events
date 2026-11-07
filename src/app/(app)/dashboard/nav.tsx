"use client";

import { CalendarHeart, LayoutTemplate, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard/events", key: "events", icon: CalendarHeart },
  { href: "/dashboard/templates", key: "templates", icon: LayoutTemplate },
  { href: "/dashboard/settings", key: "settings", icon: Settings },
] as const;

// Same links for the desktop sidebar ("side") and the mobile bottom bar ("bottom").
export function DashboardNav({ variant }: { variant: "side" | "bottom" }) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("label")}
      className={cn(
        variant === "side"
          ? "grid gap-1"
          : "fixed inset-x-0 bottom-0 z-10 grid grid-cols-3 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden",
      )}
    >
      {items.map(({ href, key, icon: Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-lg text-sm",
              variant === "side" ? "px-3 py-2" : "flex-col gap-1 py-2 text-xs",
              active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
              active && variant === "side" && "bg-muted",
            )}
          >
            <Icon className="size-5" aria-hidden />
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
}
