"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { ADMIN_BASE, ADMIN_NAV, adminActive } from "./nav-items";

/** The admin area's sections on phones, where there is no sidebar to hold them. `settings` is off in prototype mode. */
export function AdminTabs({ settings }: { settings: boolean }) {
  const t = useTranslations("admin.nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="-mx-4 overflow-x-auto border-b px-4 [scrollbar-width:none] md:hidden">
      <ul className="flex gap-1">
        {ADMIN_NAV.filter((tab) => settings || tab.key !== "settings").map(({ key, path }) => {
          const active = adminActive(pathname, path);
          return (
            <li key={key}>
              <Link
                href={ADMIN_BASE + path}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px block rounded-t-lg border-b-2 px-3 py-2.5 text-base font-medium whitespace-nowrap outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:border-input hover:text-foreground",
                )}
              >
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
