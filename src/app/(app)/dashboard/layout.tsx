import { support as supportContact } from "@/server/settings";
import { HelpMenu } from "./help-menu";
import { ConfirmHost } from "@/components/confirm";
import { Flash } from "./flash";
import { LogOut, Plus } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { signOut } from "@/server/auth";
import { db } from "@/server/db";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { prototypeMode } from "@/lib/flags";
import { isPlatformAdmin } from "@/server/admin";
import { ClientMessages } from "@/i18n/client-messages";
import { requireUserId } from "@/server/access";
import { DashboardNav } from "./nav";
import { Toaster } from "@/components/toast";

// The layout checks the session before anything renders, so entering the dashboard blocks on the server;
// moving between its pages streams behind loading.tsx.
export const instant = false;

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  // Proxy only checks that a cookie exists; this verifies the session and that the account still exists.
  const userId = await requireUserId();
  const [t, user, admin] = await Promise.all([getTranslations(), db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }), isPlatformAdmin()]);
  const name = user?.name || user?.email || "";
  const support = await supportContact();
  const home = admin ? "/dashboard/admin" : "/dashboard/events";

  return (
    <ClientMessages namespaces={["nav", "admin.nav", "design.shortcutList"]}>
    <div className="flex flex-1">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col gap-5 border-r bg-sidebar p-3 md:flex print:hidden">
        <Logo href={home} className="px-2.5 pt-2" />
        {/* An admin runs the platform and doesn't host events: no New event button, and the admin's own links below. */}
        {!admin && (
          <Link href="/dashboard/events/new" className={buttonVariants({ size: "lg", className: "w-full" })}>
            <Plus aria-hidden /> {t("events.new")}
          </Link>
        )}
        {/* The admin list is long: on a short window it scrolls, and the account stays in reach. */}
        <div className="-mx-3 min-h-0 flex-1 overflow-y-auto px-3">
          <DashboardNav variant="side" admin={admin} adminSettings={!prototypeMode()} />
        </div>
        <div className="grid gap-3">
          {!prototypeMode() && <LanguageSwitcher />}
          <div className="flex items-center justify-between gap-2 pl-2.5 text-sm font-medium text-muted-foreground">
            {t("nav.help.label")}
            <HelpMenu {...support} />
          </div>
          <div className="flex items-center gap-1 border-t pt-3">
            <Link href="/dashboard/settings" aria-label={t("nav.account")} className="row-link flex min-w-0 flex-1 items-center gap-2.5 p-1.5">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-primary uppercase">
                {name.charAt(0)}
              </span>
              <span className="grid min-w-0 leading-tight">
                <span className="truncate text-sm font-semibold">{name}</span>
                {user?.name && <span className="truncate text-xs text-muted-foreground">{user.email}</span>}
              </span>
            </Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <Button type="submit" variant="ghost" size="icon-lg" aria-label={t("nav.signOut")} className="text-muted-foreground">
                <LogOut aria-hidden />
              </Button>
            </form>
          </div>
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b bg-background px-4 py-3 md:hidden print:hidden">
          <Logo href={home} />
          <div className="flex items-center gap-1">
            {!prototypeMode() && <LanguageSwitcher />}
            <HelpMenu {...support} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-28 has-[[data-designer]]:max-w-none has-[[data-wide]]:max-w-none md:px-10 md:py-8 md:has-[[data-designer]]:px-6 md:has-[[data-designer]]:pt-5 md:has-[[data-designer]]:pb-4">{children}</main>
        <Toaster />
        <Flash />
        <ConfirmHost cancel={t("nav.cancel")} />
      </div>
      <DashboardNav variant="bottom" admin={admin} />
    </div>
    </ClientMessages>
  );
}
