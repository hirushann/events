import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { prototypeMode } from "@/lib/flags";
import { ClientMessages } from "@/i18n/client-messages";
import { requireUserId } from "@/server/access";
import { DashboardNav } from "./nav";

// The layout checks the session before anything renders, so entering the dashboard blocks on the server;
// moving between its pages streams behind loading.tsx.
export const instant = false;

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  // Proxy only checks that a cookie exists; this verifies the session and that the account still exists.
  await requireUserId();

  return (
    <ClientMessages namespaces={["nav"]}>
    <div className="flex flex-1">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col gap-8 border-r bg-sidebar p-4 md:flex">
        <Logo href="/dashboard/events" className="px-3" />
        <DashboardNav variant="side" />
        <div className="mt-auto">
          {!prototypeMode() && <LanguageSwitcher />}
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b bg-background px-4 py-3 md:hidden">
          <Logo href="/dashboard/events" />
          {!prototypeMode() && <LanguageSwitcher />}
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-28 md:p-10">{children}</main>
      </div>
      <DashboardNav variant="bottom" />
    </div>
    </ClientMessages>
  );
}
