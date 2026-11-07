import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { prototypeMode } from "@/lib/flags";
import { ClientMessages } from "@/i18n/client-messages";
import { requireUserId } from "@/server/access";
import { DashboardNav } from "./nav";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  // Proxy only checks that a cookie exists; this verifies the session and that the account still exists.
  await requireUserId();
  const t = await getTranslations("app");

  return (
    <ClientMessages namespaces={["nav"]}>
    <div className="flex flex-1">
      <aside className="hidden w-56 shrink-0 flex-col gap-6 border-r p-4 md:flex">
        <span className="px-3 font-semibold">{t("name")}</span>
        <DashboardNav variant="side" />
        <div className="mt-auto">
          {!prototypeMode() && <LanguageSwitcher />}
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b px-4 py-3 md:hidden">
          <span className="font-semibold">{t("name")}</span>
          {!prototypeMode() && <LanguageSwitcher />}
        </header>
        <main className="flex-1 p-4 pb-24 md:p-8">{children}</main>
      </div>
      <DashboardNav variant="bottom" />
    </div>
    </ClientMessages>
  );
}
