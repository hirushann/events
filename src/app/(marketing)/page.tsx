import Link from "next/link";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/language-switcher";
import { prototypeMode } from "@/lib/flags";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  const t = useTranslations();

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between px-4 py-3">
        <span className="font-semibold">{t("app.name")}</span>
        {!prototypeMode() && <LanguageSwitcher />}
      </header>
      <main className="mx-auto flex max-w-2xl flex-1 flex-col items-center justify-center gap-6 px-4 text-center">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">{t("marketing.title")}</h1>
        <p className="text-muted-foreground sm:text-lg">{t("marketing.subtitle")}</p>
        <Link href="/register" className={buttonVariants({ size: "lg" })}>
          {t("marketing.cta")}
        </Link>
      </main>
    </div>
  );
}
