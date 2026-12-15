import { supportContact } from "@/lib/support";
import { HelpMenu } from "./help-menu";
import { Tip } from "@/components/tooltip";
import { ConfirmHost } from "@/components/confirm";
import { Flash } from "./flash";
import { LogOut, Plus } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { signOut } from "@/server/auth";
import { db } from "@/server/db";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { prototypeMode } from "@/lib/flags";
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
  const [t, user] = await Promise.all([getTranslations(), db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } })]);
  const name = user?.name || user?.email || "";
  const support = supportContact();

  return (
    <ClientMessages namespaces={["nav", "design.shortcutList"]}>
    <div className="flex flex-1">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col gap-6 border-r bg-sidebar p-4 md:flex">
        <Logo href="/dashboard/events" className="px-3" />
        <Link href="/dashboard/events/new" className={buttonVariants({ size: "lg", className: "w-full" })}>
          <Plus aria-hidden /> {t("events.new")}
        </Link>
        <DashboardNav variant="side" />
        <div className="mt-auto grid gap-3">
          {!prototypeMode() && <LanguageSwitcher />}
          <div className="flex items-center justify-between gap-2 px-1 text-base text-muted-foreground">
            {t("nav.help.label")}
            <HelpMenu {...support} />
          </div>
          <div className="flex items-center gap-2 rounded-xl border bg-card p-2 shadow-xs">
            <Link href="/dashboard/settings" aria-label={t("nav.account")} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-base font-semibold text-primary-foreground uppercase">
                {name.charAt(0)}
              </span>
              <span className="grid min-w-0 leading-tight">
                <span className="truncate text-base font-semibold">{name}</span>
                {user?.name && <span className="truncate text-sm text-muted-foreground">{user.email}</span>}
              </span>
            </Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <Tip label={t("nav.signOut")}>
                <button type="submit" aria-label={t("nav.signOut")} className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground">
                  <LogOut className="size-4" aria-hidden />
                </button>
              </Tip>
            </form>
          </div>
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b bg-background px-4 py-3 md:hidden">
          <Logo href="/dashboard/events" />
          <div className="flex items-center gap-1">
            {!prototypeMode() && <LanguageSwitcher />}
            <HelpMenu {...support} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-28 has-[[data-designer]]:max-w-none has-[[data-wide]]:max-w-none md:p-10 md:has-[[data-designer]]:px-6 md:has-[[data-designer]]:pt-5 md:has-[[data-designer]]:pb-4">{children}</main>
        <Toaster />
        <Flash />
        <ConfirmHost cancel={t("nav.cancel")} />
      </div>
      <DashboardNav variant="bottom" />
    </div>
    </ClientMessages>
  );
}
