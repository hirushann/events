import { FontsWhenNear } from "@/components/fonts-when-near";
import type { Metadata } from "next";
import { cache, Suspense } from "react";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { DesignThumb } from "@/components/design-thumb";
import { Anatomy } from "@/components/home/anatomy";
import { OccasionSwitcher } from "@/components/home/occasion-switcher";
import { Designs, type Suite } from "@/components/home/designs";
import { OCCASIONS, SAMPLE_KEYS } from "@/components/home/occasions";
import { Hero } from "@/components/home/hero";
import { Glance, Hosting } from "@/components/home/host";
import { HomeRoot } from "@/components/home/motion-kit";
import { SiteHeader } from "@/components/home/site-header";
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
import { planInfo } from "@/server/settings";

// The home page: server-rendered frame and data, motion sections from src/components/home.

// Seeded templates (prisma/templates.ts) shown under Designs and offered in the try-it demo, which
// offers each occasion the ones whose event types include it. Their names, styles and event types come from the
// database, so the page says what the app's gallery says.
const FEATURED = [
  "wedding-light-the-lamp",
  "wedding-betel-welcome",
  "wedding-airmail-letter",
  "wedding-times-front-page",
  "wedding-starlit-gateway",
  "birthday-balloons",
  "almsgiving-white-lotus",
  "corporate-gala-evening",
];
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
    select: { key: true, name: true, style: true, design: true, eventTypes: true },
  });
  const featured: { key: string; name: string; style: string; types: string[]; design: Design }[] = [];
  for (const key of FEATURED) {
    const row = rows.find((x) => x.key === siblingTemplateKey(key, lang)) ?? rows.find((x) => x.key === key);
    const parsed = row && designSchema.safeParse(row.design);
    const types = Array.isArray(row?.eventTypes) ? row.eventTypes.filter((x): x is string => typeof x === "string") : [];
    if (row && parsed?.success) featured.push({ key: row.key, name: row.name, style: row.style, types, design: parsed.data });
  }
  const fonts: FontFamily[] = featured.flatMap((f) => f.design.elements.flatMap((el) => (el.type === "text" ? [el.font] : [])));
  return { featured, fontsUrl: fontsCssUrl(fonts) };
});

/** The designs read the templates per request, so they stream in behind the rest of the page. */
async function Suites() {
  const [{ featured, fontsUrl }, t, sample] = await Promise.all([loadFeatured(), getTranslations("design.styles"), getTranslations("marketing.samples")]);
  if (featured.length === 0) return null;
  const suites: Suite[] = featured.map(({ key, name, style, types, design }) => {
    // A birthday, almsgiving or company card shows that occasion's sample names and venue, not a couple's.
    const occasion = SAMPLE_KEYS.find((k) => k !== "wedding" && types.includes(OCCASIONS.find((o) => o.key === k)!.type));
    const data =
      occasion && occasion !== "wedding"
        ? { ...sampleData(design.language), hostNames: sample(`${occasion}.names`), eventTitle: sample(`${occasion}.names`), venue: sample(`${occasion}.venue`), nekath: "" }
        : sampleData(design.language);
    return {
      key,
      type: OCCASIONS.find((o) => o.key === (occasion ?? "wedding"))!.type,
      name,
      style,
      // The same label the template gallery in the app gives this style.
      styleLabel: (TEMPLATE_STYLES as readonly string[]).includes(style) ? t(style as (typeof TEMPLATE_STYLES)[number]) : style,
      thumb: <DesignThumb design={design} data={data} />,
      large: <DesignThumb design={design} data={data} width={300} />,
    };
  });
  return (
    <FontsWhenNear href={fontsUrl}>
      <Designs suites={suites} />
    </FontsWhenNear>
  );
}

/** The try-it demo with the same real templates; until they load (or with none seeded) it shows a drawn sample card. */
async function Demo() {
  const { featured, fontsUrl } = await loadFeatured();
  const templates: DemoTemplate[] = featured.map(({ key, name, types, design }) => ({ key, name, types, design }));
  return (
    <FontsWhenNear href={fontsUrl}>
      <SealPreviewer templates={templates} />
    </FontsWhenNear>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, app] = await Promise.all([getTranslations("marketing.footer"), getTranslations("app")]);
  return { title: { absolute: `${app("name")} · ${t("what")}` } };
}

// The page reads the session (calls to action lead a signed-in host to the dashboard), so it is request-bound like
// its layout. In prototype mode the layout reads no cookie, and without this Next reports the session read here.
export const instant = false;

export default async function Home() {
  const [t, app, userId, plans] = await Promise.all([getTranslations("marketing"), getTranslations("app"), currentUserId(), planInfo()]);
  const signedIn = userId !== null; // header, calls to action and footer lead to the dashboard

  return (
    <ClientMessages namespaces={["marketing"]}>
      <HomeRoot signedIn={signedIn}>
        <div className="min-h-svh bg-background text-foreground antialiased selection:bg-petal">
          <SiteHeader brand={app("name")} />
          <main>
            <Hero />
            <Glance />
            <Anatomy />
            <Suspense fallback={<SealPreviewer templates={[]} />}>
              <Demo />
            </Suspense>
            <OccasionSwitcher />
            <RsvpSimulator />
            <Hosting />
            <Suspense>
              <Suites />
            </Suspense>
            <Process />
            <Pricing plans={plans} />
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
      </HomeRoot>
    </ClientMessages>
  );
}
