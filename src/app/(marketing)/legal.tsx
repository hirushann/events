import type { Metadata } from "next";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { MarketingHeader } from "./chrome";
import { SiteFooter } from "./site-footer";

// Plain-language drafts for early testers, marked for legal review. Text lives in `legal.*`.
const SECTIONS = {
  privacy: ["collect", "use", "share", "keep", "rights"],
  terms: ["testing", "account", "content", "fair", "ending"],
} as const;
const UPDATED = new Date("2026-11-08T00:00:00Z");

export async function legalMetadata(kind: keyof typeof SECTIONS): Promise<Metadata> {
  const t = await getTranslations("legal");
  return { title: t(`${kind}.title`), description: t(`${kind}.intro`) };
}

export async function LegalPage({ kind }: { kind: keyof typeof SECTIONS }) {
  const [t, format] = await Promise.all([getTranslations("legal"), getFormatter()]);
  return (
    <div className="flex flex-1 flex-col">
      <MarketingHeader />
      <main className="mx-auto grid w-full max-w-2xl flex-1 content-start gap-6 px-4 py-10">
        <p role="note" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          {t("draft")}
        </p>
        <div className="grid gap-2">
          <h1 className="text-3xl font-semibold">{t(`${kind}.title`)}</h1>
          <p className="text-sm text-muted-foreground">{t("updated", { date: format.dateTime(UPDATED, { dateStyle: "long", timeZone: "UTC" }) })}</p>
          <p className="text-muted-foreground">{t(`${kind}.intro`)}</p>
        </div>
        {SECTIONS[kind].map((key) => (
          <section key={key} className="grid gap-1.5">
            <h2 className="text-lg font-semibold">{t(`${kind}.sections.${key}.title` as never)}</h2>
            <p className="leading-relaxed">{t(`${kind}.sections.${key}.body` as never)}</p>
          </section>
        ))}
        <Link href="/" className="text-sm underline underline-offset-4">
          {t("back")}
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
