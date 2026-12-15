import type { Metadata } from "next";
import { cache, Suspense } from "react";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { cormorant, jakarta } from "@/app/fonts";
import { DesignThumb } from "@/components/design-thumb";
import { Anatomy } from "@/components/home/anatomy";
import { AtelierHeader } from "@/components/home/atelier-header";
import { CeremonySwitcher } from "@/components/home/ceremony-switcher";
import { HeritageSuites, type Suite } from "@/components/home/heritage-suites";
import { Hero } from "@/components/home/hero";
import { AtelierRoot, Grain } from "@/components/home/motion-kit";
import { RsvpSimulator } from "@/components/home/rsvp-simulator";
import { SealPreviewer, type DemoTemplate } from "@/components/home/seal-previewer";
import { ClosingCta, Faq, Pricing, Process, Stories } from "@/components/home/sections";
import { ClientMessages } from "@/i18n/client-messages";
import { sampleData } from "@/lib/design/data";
import { designSchema, fontsCssUrl, TEMPLATE_STYLES, type Design, type FontFamily } from "@/lib/design/schema";
import { siblingTemplateKey } from "@/lib/guest-page";
import { currentUserId } from "@/server/access";
import { getLocale } from "next-intl/server";
import { SiteFooter } from "./site-footer";
import { db } from "@/server/db";

// The home page, an editorial "atelier": server-rendered frame and data, motion sections from src/components/home.

// Seeded templates (prisma/templates.ts) shown in the heritage suites and offered in the try-it demo. Their
// names and styles come from the database, so the page says what the app's gallery says.
const FEATURED = ["wedding-light-the-lamp", "wedding-betel-welcome", "wedding-airmail-letter", "wedding-times-front-page", "wedding-starlit-gateway"];
// The one photograph on the page, from Wikimedia Commons (credit required by its licence).
// The three stories in the locale files are placeholders. Set this to true once real ones replace them; the photo
// credit in the footer belongs to that section and shows with it.
const SHOW_STORIES: boolean = false;
const CREDIT = { title: "A traditional Sri Lankan wedding ceremony", by: "Chethikapri", licence: "CC BY-SA 4.0", href: "https://commons.wikimedia.org/w/index.php?curid=129301714" };

/** The featured templates in the visitor's language (the English one when a translation is missing), once per request. */
const loadFeatured = cache(async () => {
  await connection();
  const locale = await getLocale();
  const lang = locale === "si" || locale === "ta" ? locale : "en";
  const rows = await db.template.findMany({
    where: { isActive: true, key: { in: [...FEATURED, ...FEATURED.map((key) => siblingTemplateKey(key, lang))] } },
    select: { key: true, name: true, style: true, design: true },
  });
  const featured: { key: string; name: string; style: string; design: Design }[] = [];
  for (const key of FEATURED) {
    const row = rows.find((x) => x.key === siblingTemplateKey(key, lang)) ?? rows.find((x) => x.key === key);
    const parsed = row && designSchema.safeParse(row.design);
    if (row && parsed?.success) featured.push({ key: row.key, name: row.name, style: row.style, design: parsed.data });
  }
  const fonts: FontFamily[] = featured.flatMap((f) => f.design.elements.flatMap((el) => (el.type === "text" ? [el.font] : [])));
  return { featured, fontsUrl: fontsCssUrl(fonts) };
});

/** The heritage suites read the templates per request, so they stream in behind the rest of the page. */
async function Suites() {
  const [{ featured, fontsUrl }, t] = await Promise.all([loadFeatured(), getTranslations("design.styles")]);
  if (featured.length === 0) return null;
  const suites: Suite[] = featured.map(({ key, name, style, design }) => {
    const data = sampleData(design.language);
    return {
      key,
      name,
      style,
      // The same label the template gallery in the app gives this style.
      styleLabel: (TEMPLATE_STYLES as readonly string[]).includes(style) ? t(style as (typeof TEMPLATE_STYLES)[number]) : style,
      thumb: <DesignThumb design={design} data={data} width={280} />,
      large: <DesignThumb design={design} data={data} width={300} />,
    };
  });
  return (
    <>
      <link rel="stylesheet" href={fontsUrl} precedence="default" />
      <HeritageSuites suites={suites} />
    </>
  );
}

/** The try-it demo with the same real templates; until they load (or with none seeded) it shows a drawn sample card. */
async function Demo() {
  const { featured, fontsUrl } = await loadFeatured();
  const templates: DemoTemplate[] = featured.map(({ key, name, design }) => ({ key, name, design }));
  return (
    <>
      {templates.length > 0 && <link rel="stylesheet" href={fontsUrl} precedence="default" />}
      <SealPreviewer templates={templates} />
    </>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, app] = await Promise.all([getTranslations("marketing.footer"), getTranslations("app")]);
  return { title: { absolute: `${app("name")} · ${t("what")}` } };
}

export default async function Home() {
  const [t, app, userId] = await Promise.all([getTranslations("marketing"), getTranslations("app"), currentUserId()]);
  const signedIn = userId !== null; // header, calls to action and footer lead to the dashboard

  return (
    <ClientMessages namespaces={["marketing"]}>
      <AtelierRoot signedIn={signedIn}>
        <div className={`${cormorant.variable} ${jakarta.variable} min-h-svh bg-alabaster font-atelier text-ink antialiased selection:bg-brass/30`}>
          <Grain />
          <AtelierHeader brand={app("name")} />
          <main>
            <Hero />
            <Anatomy />
            <Suspense fallback={<SealPreviewer templates={[]} />}>
              <Demo />
            </Suspense>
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
          <SiteFooter signedIn={signedIn}>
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
          </SiteFooter>
        </div>
      </AtelierRoot>
    </ClientMessages>
  );
}
