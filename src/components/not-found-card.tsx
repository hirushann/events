import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BrandName, LogoMark } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";

/**
 * The branded 404: mark, wordmark, and ways back to the host's events and the home page. With a `locale` it reads
 * no cookies (the global 404 must stay static); without one it follows the host's language.
 */
export async function NotFoundCard({ locale }: { locale?: string }) {
  const [t, app] = await Promise.all([
    locale ? getTranslations({ locale, namespace: "notFound" }) : getTranslations("notFound"),
    locale ? getTranslations({ locale, namespace: "app" }) : getTranslations("app"),
  ]);
  return (
    <main className="grid w-full max-w-md justify-items-center gap-5 rounded-3xl border border-brass/30 bg-card px-6 py-12 text-center shadow-sm sm:px-10">
      <Link href="/" className="flex items-center gap-2.5 rounded-md font-heading text-2xl font-semibold whitespace-nowrap">
        <LogoMark />
        <span>
          <BrandName name={app("name")} />
        </span>
      </Link>
      <p aria-hidden className="font-heading text-display-lg leading-none font-semibold text-brass lining-nums">
        {t("code")}
      </p>
      <div className="grid gap-2">
        <h1 className="font-heading text-3xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("body")}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {/* Signed-out visitors are sent on to the login page. */}
        <Link href="/dashboard/events" className={buttonVariants({ size: "lg" })}>
          {t("dashboard")}
        </Link>
        <Link href="/" className={buttonVariants({ size: "lg", variant: "outline" })}>
          {t("home")}
        </Link>
      </div>
    </main>
  );
}
