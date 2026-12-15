import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { prototypeMode } from "@/lib/flags";
import { currentUserId } from "@/server/access";

// Header for the legal pages (the home page sets its own, see page.tsx). The footer is SiteFooter.

export async function MarketingHeader() {
  const [t, userId] = await Promise.all([getTranslations("marketing.nav"), currentUserId()]);
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
      <Logo />
      <div className="flex items-center gap-2">
        {!prototypeMode() && <LanguageSwitcher />}
        <Link href={userId ? "/dashboard" : "/login"} className={buttonVariants({ variant: "ghost" })}>
          {userId ? t("dashboard") : t("signIn")}
        </Link>
      </div>
    </header>
  );
}
