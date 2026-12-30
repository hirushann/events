"use client";

import { Armchair, BellRing, Eye, FileDown, UserPlus, Users, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { petalPath } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { EASE, MaskedLines, PANEL, Reveal } from "./motion-kit";

// What the page says in plain words: the four facts under the hero, and the host's side of the product (the rest of
// the page shows the guest's side). Every line here is something the app does today.

const GLANCE = ["languages", "link", "noapp", "nekath"] as const;

/** Four facts, straight after the hero, for the visitor who reads no further. */
export function Glance() {
  const t = useTranslations("marketing.glance");
  return (
    <section aria-label={t("label")} className="border-b border-border bg-card">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        {/* The gaps show the hairline colour behind the cells, so the rules hold at one, two and four columns. */}
        <dl className="grid grid-cols-[minmax(0,1fr)] gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
          {GLANCE.map((key) => (
            <div key={key} className="bg-card py-7 sm:px-7 sm:max-lg:odd:pl-0 lg:py-9 lg:first:pl-0 lg:last:pr-0">
              <dt className="flex items-baseline gap-2.5 font-heading text-xl text-foreground">
                <svg viewBox="-24 -78 48 80" aria-hidden className="h-3.5 w-2 shrink-0 text-primary">
                  <path d={petalPath(76, 22)} fill="currentColor" />
                </svg>
                {t(`${key}.title`)}
              </dt>
              <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(`${key}.body`)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const FEATURES: { key: "households" | "track" | "reminders" | "seating" | "cohosts" | "print"; icon: LucideIcon }[] = [
  { key: "households", icon: Users },
  { key: "track", icon: Eye },
  { key: "reminders", icon: BellRing },
  { key: "seating", icon: Armchair },
  { key: "cohosts", icon: UserPlus },
  { key: "print", icon: FileDown },
];

// The sample replies: the same three functions the page uses above, with the share of each one's seats filled.
const COUNTS = [
  { fn: "poruwa", coming: 212, share: 0.78 },
  { fn: "reception", coming: 348, share: 0.86 },
  { fn: "homecoming", coming: 96, share: 0.58 },
] as const;
const ROWS = [
  { key: "r1", stage: "replied", tone: "bg-success/10 text-success" },
  { key: "r2", stage: "opened", tone: "bg-petal text-primary" },
  { key: "r3", stage: "sent", tone: "bg-muted text-muted-foreground" },
] as const;
const HOUSEHOLDS = { total: 164, replied: 128 };

/** The host's side: guest list, replies, reminders, seating, co-hosts, print. */
export function Hosting() {
  const t = useTranslations("marketing.host");
  const fn = useTranslations("marketing.anatomy.functions");
  return (
    <section id="hosting" aria-labelledby="hosting-title" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-7xl px-5 py-28 md:px-8 lg:py-36">
        <div className="max-w-3xl">
          <h2 id="hosting-title" className="font-heading text-display text-foreground">
            <MaskedLines lines={[t("title")]} />
          </h2>
          <Reveal delay={0.1}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">{t("body")}</p>
          </Reveal>
        </div>

        <div className="mt-16 grid grid-cols-[minmax(0,1fr)] items-start gap-14 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
          {/* A drawn sample of the replies page, not a live control. */}
          <Reveal role="img" aria-label={t("mock.label")} className="rounded-[1.75rem] bg-background p-3 sm:p-7">
            <div className={cn(PANEL, "p-6 sm:p-7")}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="font-heading text-2xl text-foreground">{t("mock.title")}</p>
                <p className="text-sm text-muted-foreground">{t("mock.progress", HOUSEHOLDS)}</p>
              </div>
              <ul className="mt-6 space-y-5">
                {COUNTS.map(({ fn: key, coming, share }, i) => (
                  <li key={key}>
                    <div className="flex items-baseline justify-between gap-4 text-sm">
                      <span className="font-medium text-foreground">{fn(`${key}.name`)}</span>
                      <span className="text-muted-foreground tabular-nums">{t("mock.coming", { count: coming })}</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                      <motion.div
                        className="h-full origin-left rounded-full bg-primary"
                        style={{ width: `${share * 100}%` }}
                        initial={{ scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true, amount: 0.6 }}
                        transition={{ duration: 1.1, ease: EASE, delay: 0.15 + i * 0.12 }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <ul className="mt-7 divide-y divide-border border-t border-border">
                {ROWS.map(({ key, stage, tone }) => (
                  <li key={key} className="flex items-center justify-between gap-4 py-3.5">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">{t(`mock.rows.${key}.name`)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{t(`mock.rows.${key}.detail`)}</span>
                    </span>
                    <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-medium", tone)}>{t(`mock.stage.${stage}`)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 flex items-start gap-2.5 rounded-xl bg-muted px-3.5 py-3 text-sm text-foreground">
                <BellRing aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} />
                {t("mock.reminder", { count: HOUSEHOLDS.total - HOUSEHOLDS.replied })}
              </p>
            </div>
          </Reveal>

          <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-10 sm:grid-cols-2">
            {FEATURES.map(({ key, icon: Icon }, i) => (
              <li key={key} className="border-t border-border py-7">
                <Reveal delay={(i % 2) * 0.08}>
                  <Icon aria-hidden className="size-5 text-primary" strokeWidth={1.5} />
                  <h3 className="mt-4 font-heading text-xl text-foreground">{t(`features.${key}.title`)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(`features.${key}.body`)}</p>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
