"use client";

import {
  Bug,
  CalendarHeart,
  CreditCard,
  LayoutDashboard,
  LayoutTemplate,
  MessageCircle,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  TicketPercent,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ADMIN_BASE, ADMIN_GROUPS, ADMIN_NAV, adminActive } from "./admin/nav-items";

const items = [
  { href: "/dashboard/events", key: "events", icon: CalendarHeart },
  { href: "/dashboard/templates", key: "templates", icon: LayoutTemplate },
  { href: "/dashboard/settings", key: "settings", icon: Settings },
] as const;

const ADMIN_ICONS: Record<(typeof ADMIN_NAV)[number]["key"], LucideIcon> = {
  overview: LayoutDashboard,
  users: Users,
  events: CalendarHeart,
  payments: CreditCard,
  plans: Tags,
  coupons: TicketPercent,
  templates: LayoutTemplate,
  site: SlidersHorizontal,
  logs: Bug,
  settings: MessageCircle,
};

const row = "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-base font-medium outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50";

/** One sidebar row. */
function SideLink({ href, active, icon: Icon, children }: { href: string; active: boolean; icon: LucideIcon; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(row, active ? "bg-sidebar-accent text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
    >
      <Icon className={cn("size-[1.125rem] shrink-0", active ? "text-primary" : "opacity-80")} aria-hidden />
      {children}
    </Link>
  );
}

/**
 * A platform admin's sidebar, on every dashboard page: Overview, then the sections in groups. An admin runs the
 * platform and doesn't host events, so the host's links (Events, Templates, New event) are not shown to them.
 */
function AdminSide({ settings }: { settings: boolean }) {
  const t = useTranslations("admin.nav");
  const pathname = usePathname();
  const shown = ADMIN_NAV.filter((item) => settings || item.key !== "settings");
  const link = ({ key, path }: (typeof ADMIN_NAV)[number]) => (
    <SideLink href={ADMIN_BASE + path} active={adminActive(pathname, path)} icon={ADMIN_ICONS[key]}>
      {t(key)}
    </SideLink>
  );

  return (
    <nav aria-label={t("label")} className="grid gap-5">
      <div className="grid gap-3">
        <p className="flex items-center gap-2 px-2.5 text-sm font-semibold text-foreground">
          <ShieldCheck className="size-4 text-primary" aria-hidden />
          {t("title")}
        </p>
        {shown.filter((item) => item.group === null).map((item) => <div key={item.key}>{link(item)}</div>)}
      </div>
      {ADMIN_GROUPS.map((group) => {
        const members = shown.filter((item) => item.group === group);
        if (members.length === 0) return null;
        return (
          <div key={group} className="grid gap-1">
            <p id={`admin-nav-${group}`} className="px-2.5 pb-0.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {t(`group.${group}`)}
            </p>
            <ul aria-labelledby={`admin-nav-${group}`} className="grid gap-0.5">
              {members.map((item) => <li key={item.key}>{link(item)}</li>)}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

// Same links for the desktop sidebar ("side") and the mobile bottom bar ("bottom").
/**
 * `admin`: a platform admin gets the admin area's links instead of the host's (`AdminSide`; on a phone the bar
 * holds the admin area and the account, and the area's tab strip has its sections). `adminSettings`: the
 * WhatsApp/SMS section, off in prototype mode.
 */
export function DashboardNav({ variant, admin = false, adminSettings = false }: { variant: "side" | "bottom"; admin?: boolean; adminSettings?: boolean }) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  if (variant === "side") {
    if (admin) return <AdminSide settings={adminSettings} />;
    return (
      <nav aria-label={t("label")} className="grid gap-1">
        {items.map(({ href, key, icon }) => (
          <SideLink key={href} href={href} active={pathname.startsWith(href)} icon={icon}>
            {t(key)}
          </SideLink>
        ))}
      </nav>
    );
  }

  const bar = admin ? ([{ href: ADMIN_BASE, key: "admin", icon: ShieldCheck }, items[2]] as const) : items;
  return (
    <nav
      aria-label={t("label")}
      className={cn("fixed inset-x-0 bottom-0 z-20 grid border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden print:hidden", admin ? "grid-cols-2" : "grid-cols-3")}
    >
      {bar.map(({ href, key, icon: Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className={cn("size-5", active ? "text-primary" : "opacity-80")} aria-hidden />
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
}
