import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { cormorant, jakarta } from "@/app/fonts";
import { DesignThumb } from "@/components/design-thumb";
import { Anatomy } from "@/components/home/anatomy";
import { AtelierHeader } from "@/components/home/atelier-header";
import { CeremonySwitcher } from "@/components/home/ceremony-switcher";
import { HeritageSuites, type Suite, type SuiteCategory } from "@/components/home/heritage-suites";
import { Hero } from "@/components/home/hero";
import { AtelierRoot, Grain } from "@/components/home/motion-kit";
import { RsvpSimulator } from "@/components/home/rsvp-simulator";
import { SealPreviewer } from "@/components/home/seal-previewer";
import { ClosingCta, Faq, Pricing, Process, Stories } from "@/components/home/sections";
import { ClientMessages } from "@/i18n/client-messages";
import { sampleData } from "@/lib/design/data";
import { designSchema, fontsCssUrl, type FontFamily } from "@/lib/design/schema";
import { db } from "@/server/db";

// The home page, an editorial "atelier": server-rendered frame and data, motion sections from src/components/home.

// Seeded templates (prisma/templates.ts) shown in the heritage suites, with the filter each belongs under.
const SUITES: Record<string, SuiteCategory> = {
  "wedding-light-the-lamp": "kandyan",
  "wedding-betel-welcome": "kandyan",
  "wedding-airmail-letter": "coastal",
  "wedding-times-front-page": "minimal",
  "wedding-starlit-gateway": "chapel",
};
// The one photograph on the page, from Wikimedia Commons (credit required by its licence).
// The three stories in the locale files are placeholders. Set this to true once real ones replace them; the photo
// credit in the footer belongs to that section and shows with it.
const SHOW_STORIES: boolean = false;
const CREDIT = { title: "A traditional Sri Lankan wedding ceremony", by: "Chethikapri", licence: "CC BY-SA 4.0", href: "https://commons.wikimedia.org/w/index.php?curid=129301714" };

/** The heritage suites read the templates per request, so they stream in behind the rest of the page. */
async function Suites() {
  await connection();
  const rows = await db.template.findMany({
    where: { isActive: true, key: { in: Object.keys(SUITES) } },
    select: { key: true, name: true, design: true },
    orderBy: { sortOrder: "asc" },
  });
  const suites: Suite[] = [];
  const fonts: FontFamily[] = [];
  for (const row of rows) {
    const parsed = designSchema.safeParse(row.design);
    if (!parsed.success) continue;
    const design = parsed.data;
    const data = sampleData(design.language);
    fonts.push(...design.elements.flatMap((el) => (el.type === "text" ? [el.font] : [])));
    suites.push({
      key: row.key,
      name: row.name,
      category: SUITES[row.key],
      thumb: <DesignThumb design={design} data={data} width={280} />,
      large: <DesignThumb design={design} data={data} width={300} />,
    });
  }
  if (suites.length === 0) return null;
  return (
    <>
      <link rel="stylesheet" href={fontsCssUrl(fonts)} precedence="default" />
      <HeritageSuites suites={suites} />
    </>
  );
}

async function Year() {
  await connection(); // the year is read at request time, not frozen into a prerender
  const t = await getTranslations("marketing.footer");
  return <p>{t("year", { year: new Date().getFullYear() })}</p>;
}

export default async function Home() {
  const [t, app] = await Promise.all([getTranslations("marketing"), getTranslations("app")]);

  return (
    <ClientMessages namespaces={["marketing"]}>
      <AtelierRoot>
        <div className={`${cormorant.variable} ${jakarta.variable} min-h-svh bg-alabaster font-atelier text-ink antialiased selection:bg-brass/30`}>
          <Grain />
          <AtelierHeader brand={app("name")} />
          <main>
            <Hero />
            <Anatomy />
            <SealPreviewer />
            <CeremonySwitcher />
            <RsvpSimulator />
            <Suspense>
              <Suites />
            </Suspense>
            <Process />
            <Pricing />
            {SHOW_STORIES && <Stories />}
            <Faq />
            <ClosingCta />
          </main>
          <footer className="border-t border-brass/25">
            <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-12 font-atelier text-sm text-stone md:flex-row md:items-center md:justify-between md:px-8">
              <div>
                <p className="font-display text-2xl text-ink">{app("name")}</p>
                <p className="mt-1">{t("footer.what")}</p>
              </div>
              <nav aria-label={t("footer.what")} className="flex gap-6">
                <Link href="/privacy" className="hover:text-ink">
                  {t("footer.privacy")}
                </Link>
                <Link href="/terms" className="hover:text-ink">
                  {t("footer.terms")}
                </Link>
                <Link href="/login" className="hover:text-ink">
                  {t("footer.signIn")}
                </Link>
              </nav>
            </div>
            <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-5 pb-10 font-atelier text-xs text-stone/80 md:px-8">
              <Suspense>
                <Year />
              </Suspense>
{SHOW_STORIES && (
              <p>
                {t("footer.photos")}:{" "}
                {t.rich("footer.credit", {
                  ...CREDIT,
                  link: (chunks) => (
                    <a href={CREDIT.href} rel="noopener" target="_blank" className="underline underline-offset-2">
                      {chunks}
                    </a>
                  ),
                })}
              </p>
)}
            </div>
          </footer>
        </div>
      </AtelierRoot>
    </ClientMessages>
  );
}
