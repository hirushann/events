import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { support as supportContact } from "@/server/settings";

async function Year() {
  await connection(); // the year is read at request time, not frozen into a prerender
  const t = await getTranslations("marketing.footer");
  return <p>{t("year", { year: new Date().getFullYear() })}</p>;
}

const HEAD = "text-sm font-semibold text-foreground";

/** Footer for the home page and the legal pages: about, help (shown once SUPPORT_* are set) and the site's links. */
export async function SiteFooter({ signedIn = false, children }: { signedIn?: boolean; /** Extra small print (photo credit). */ children?: React.ReactNode }) {
  const [t, app] = await Promise.all([getTranslations("marketing.footer"), getTranslations("app")]);
  const support = await supportContact();
  return (
    <footer className="border-t border-border bg-background text-sm text-muted-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <section id="about" aria-labelledby="about-title" className="max-w-md scroll-mt-24">
          <p className="font-heading text-2xl text-foreground">{app("name")}</p>
          <h2 id="about-title" className={`mt-4 ${HEAD}`}>
            {t("aboutTitle")}
          </h2>
          <p className="mt-2 leading-relaxed">{t("about")}</p>
        </section>
        {(support.whatsapp || support.email) && (
          <section aria-labelledby="help-title">
            <h2 id="help-title" className={HEAD}>
              {t("helpTitle")}
            </h2>
            <ul className="mt-3 grid gap-2">
              {support.whatsapp && (
                <li>
                  <a href={support.whatsapp.href} target="_blank" rel="noopener noreferrer" className="tap text-foreground hover:underline">
                    {t("whatsapp")}: {support.whatsapp.label}
                  </a>
                </li>
              )}
              {support.email && (
                <li>
                  <a href={support.email.href} className="tap text-foreground hover:underline">
                    {support.email.label}
                  </a>
                </li>
              )}
            </ul>
          </section>
        )}
        <nav aria-label={t("what")} className="grid content-start gap-2">
          <Link href="/#about" className="tap hover:text-foreground">
            {t("aboutTitle")}
          </Link>
          <Link href="/privacy" className="tap hover:text-foreground">
            {t("privacy")}
          </Link>
          <Link href="/terms" className="tap hover:text-foreground">
            {t("terms")}
          </Link>
          <Link href={signedIn ? "/dashboard" : "/login"} className="tap hover:text-foreground">
            {signedIn ? t("dashboard") : t("signIn")}
          </Link>
        </nav>
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-5 pb-10 text-xs text-muted-foreground md:px-8">
        <Suspense>
          <Year />
        </Suspense>
        {children}
      </div>
    </footer>
  );
}
