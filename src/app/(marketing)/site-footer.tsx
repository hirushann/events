import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { supportContact } from "@/lib/support";

async function Year() {
  await connection(); // the year is read at request time, not frozen into a prerender
  const t = await getTranslations("marketing.footer");
  return <p>{t("year", { year: new Date().getFullYear() })}</p>;
}

const HEAD = "text-[0.68rem] font-medium tracking-[0.2em] text-stone uppercase";

/** Footer for the home page and the legal pages: about, help (shown once SUPPORT_* are set) and the site's links. */
export async function SiteFooter({ signedIn = false, children }: { signedIn?: boolean; /** Extra small print (photo credit). */ children?: React.ReactNode }) {
  const [t, app] = await Promise.all([getTranslations("marketing.footer"), getTranslations("app")]);
  const support = supportContact();
  return (
    <footer className="border-t border-brass/25 bg-alabaster text-sm text-stone">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <section id="about" aria-labelledby="about-title" className="max-w-md scroll-mt-24">
          <p className="font-heading text-2xl text-ink">{app("name")}</p>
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
                  <a href={support.whatsapp.href} target="_blank" rel="noopener noreferrer" className="text-ink hover:underline">
                    {t("whatsapp")}: {support.whatsapp.label}
                  </a>
                </li>
              )}
              {support.email && (
                <li>
                  <a href={support.email.href} className="text-ink hover:underline">
                    {support.email.label}
                  </a>
                </li>
              )}
            </ul>
          </section>
        )}
        <nav aria-label={t("what")} className="grid content-start gap-2">
          <Link href="/#about" className="hover:text-ink">
            {t("aboutTitle")}
          </Link>
          <Link href="/privacy" className="hover:text-ink">
            {t("privacy")}
          </Link>
          <Link href="/terms" className="hover:text-ink">
            {t("terms")}
          </Link>
          <Link href={signedIn ? "/dashboard" : "/login"} className="hover:text-ink">
            {signedIn ? t("dashboard") : t("signIn")}
          </Link>
        </nav>
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-5 pb-10 text-xs text-stone/80 md:px-8">
        <Suspense>
          <Year />
        </Suspense>
        {children}
      </div>
    </footer>
  );
}
