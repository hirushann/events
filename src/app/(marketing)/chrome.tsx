import Link from "next/link";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { prototypeMode } from "@/lib/flags";

// Header and footer shared by the landing page and the legal pages.

export function MarketingHeader() {
  const t = useTranslations("marketing");
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
      <Logo />
      <div className="flex items-center gap-2">
        {!prototypeMode() && <LanguageSwitcher />}
        <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
          {t("signIn")}
        </Link>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  const t = useTranslations("marketing.footer");
  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <Logo />
        <nav className="flex gap-4">
          <Link href="/privacy" className="hover:text-foreground hover:underline">
            {t("privacy")}
          </Link>
          <Link href="/terms" className="hover:text-foreground hover:underline">
            {t("terms")}
          </Link>
        </nav>
        <p>{t("contact")}</p>
      </div>
    </footer>
  );
}
