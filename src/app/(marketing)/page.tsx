import { CalendarClock, ClipboardList, Languages, LayoutDashboard, MessageCircle, Palette, Send, Sparkles, UsersRound } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { DesignThumb } from "@/components/design-thumb";
import { buttonVariants } from "@/components/ui/button";
import { sampleData } from "@/lib/design/data";
import { designSchema, fontsCssUrl } from "@/lib/design/schema";
import { db } from "@/server/db";
import { MarketingFooter, MarketingHeader } from "./chrome";

const STEPS = [
  { key: "design", icon: Palette },
  { key: "share", icon: Send },
  { key: "rsvp", icon: ClipboardList },
  { key: "manage", icon: LayoutDashboard },
] as const;
const FEATURES = [
  { key: "whatsapp", icon: MessageCircle },
  { key: "languages", icon: Languages },
  { key: "functions", icon: CalendarClock },
  { key: "households", icon: UsersRound },
  { key: "nekath", icon: Sparkles },
  { key: "dashboard", icon: LayoutDashboard },
] as const;
const FAQ = ["account", "cost", "change", "privacy", "print"] as const;
const SAMPLE_TEMPLATE = "wedding-floral-blush"; // seeded from prisma/templates.ts

export default async function Home() {
  await connection(); // the sample template is read per request
  const [t, template] = await Promise.all([
    getTranslations("marketing"),
    db.template.findUnique({ where: { key: SAMPLE_TEMPLATE }, select: { design: true } }),
  ]);
  const parsed = template && designSchema.safeParse(template.design);
  const design = parsed?.success ? parsed.data : null; // no sample section on an unseeded database

  return (
    <div className="flex flex-1 flex-col">
      <MarketingHeader />
      <main className="flex-1">
        <section className="mx-auto grid max-w-5xl gap-6 px-4 py-14 sm:py-20">
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{t("title")}</h1>
          <p className="max-w-xl text-lg text-muted-foreground">{t("subtitle")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/register" className={buttonVariants({ size: "lg" })}>
              {t("cta")}
            </Link>
            <a href="#how" className={buttonVariants({ size: "lg", variant: "outline" })}>
              {t("seeHow")}
            </a>
          </div>
          <p className="text-sm text-muted-foreground">{t("heroNote")}</p>
        </section>

        <section id="how" aria-labelledby="how-title" className="border-y bg-muted/40">
          <div className="mx-auto grid max-w-5xl gap-8 px-4 py-14">
            <h2 id="how-title" className="text-2xl font-semibold">{t("howTitle")}</h2>
            <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ key, icon: Icon }, i) => (
                <li key={key} className="grid content-start gap-2">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="grid size-8 place-items-center rounded-full bg-primary text-sm text-primary-foreground">{i + 1}</span>
                    <Icon className="size-5 text-muted-foreground" aria-hidden />
                    {t(`steps.${key}.title`)}
                  </span>
                  <p className="text-sm text-muted-foreground">{t(`steps.${key}.body`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="features-title" className="mx-auto grid max-w-5xl gap-8 px-4 py-14">
          <h2 id="features-title" className="text-2xl font-semibold">{t("featuresTitle")}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ key, icon: Icon }) => (
              <li key={key} className="grid content-start gap-1.5 rounded-xl border p-5">
                <Icon className="size-6 text-primary" aria-hidden />
                <h3 className="font-medium">{t(`features.${key}.title`)}</h3>
                <p className="text-sm text-muted-foreground">{t(`features.${key}.body`)}</p>
              </li>
            ))}
          </ul>
        </section>

        {design && (
          <section aria-labelledby="sample-title" className="border-y bg-muted/40">
            <div className="mx-auto grid max-w-5xl items-center gap-8 px-4 py-14 md:grid-cols-[1fr_auto]">
              <div className="grid justify-items-start gap-4">
                <h2 id="sample-title" className="text-2xl font-semibold">{t("sampleTitle")}</h2>
                <p className="max-w-md text-muted-foreground">{t("sampleBody")}</p>
                <Link href="/register" className={buttonVariants({ size: "lg" })}>
                  {t("sampleCta")}
                </Link>
              </div>
              <link rel="stylesheet" href={fontsCssUrl(design.elements.flatMap((el) => (el.type === "text" ? [el.font] : [])))} precedence="default" />
              <div className="justify-self-center overflow-hidden rounded-xl border bg-background shadow-lg">
                <DesignThumb design={design} data={sampleData(design.language)} width={280} />
              </div>
            </div>
          </section>
        )}

        <section aria-labelledby="faq-title" className="mx-auto grid max-w-3xl gap-6 px-4 py-14">
          <h2 id="faq-title" className="text-2xl font-semibold">{t("faqTitle")}</h2>
          <div className="grid gap-2">
            {FAQ.map((key) => (
              <details key={key} className="rounded-lg border px-4 py-3">
                <summary className="cursor-pointer font-medium">{t(`faq.${key}.q`)}</summary>
                <p className="mt-2 text-sm text-muted-foreground">{t(`faq.${key}.a`)}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
