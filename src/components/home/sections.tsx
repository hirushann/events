"use client";

import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import Image from "next/image";
import { PAID_PLANS, planHighlights, type PlanInfo } from "@/lib/plans";
import { petalPath } from "@/lib/brand";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { CurrencySwitch } from "./site-header";
import { EASE, MaskedLines, PANEL, Reveal, useCurrency, useSignedIn } from "./motion-kit";

// The plainer sections: process, pricing, stories, questions, closing call.

const STEPS = ["design", "share", "rsvp"] as const;

export function Process() {
  const t = useTranslations("marketing");
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.75", "end 0.6"] });
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  return (
    <section id="process" ref={ref} aria-labelledby="process-title" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-28 md:px-8 lg:py-36">
      <h2 id="process-title" className="max-w-3xl font-heading text-display text-foreground">
        <MaskedLines lines={[t("process.title")]} />
      </h2>
      <div className="relative mt-16">
        <div aria-hidden className="h-0.5 rounded-full bg-border" />
        <motion.div aria-hidden style={{ scaleX }} className="absolute inset-x-0 top-0 h-0.5 origin-left rounded-full bg-primary" />
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-12 pt-10 md:grid-cols-3">
          {STEPS.map((key, i) => (
            <li key={key}>
              <Reveal delay={i * 0.12}>
                <p className="font-heading text-display text-primary">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-4 font-heading text-2xl text-foreground">{t(`steps.${key}.title`)}</h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">{t(`steps.${key}.body`)}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// What every plan has; the rest is each plan's features, which the admin switches (planHighlights).
const INCLUDED = ["i1", "i2"] as const;

/** `plans`: the live prices and limits (an admin can change them), shared with checkout. */
export function Pricing({ plans }: { plans: PlanInfo }) {
  const PLANS = PAID_PLANS.map((plan) => ({ ...plans[plan], ...planHighlights(plan, plans) }));
  const t = useTranslations("marketing.pricing");
  const { currency } = useCurrency();
  const money = new Intl.NumberFormat("en-LK", { style: "currency", currency, maximumFractionDigits: 0 });
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-7xl px-5 py-28 md:px-8 lg:py-36">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 id="pricing-title" className="font-heading text-display text-foreground">
              <MaskedLines lines={[t("title")]} />
            </h2>
            <p className="mt-6 text-lg text-muted-foreground">{t("body")}</p>
            <p className="mt-4 font-heading text-2xl text-primary">{t("free")}</p>
          </div>
          <CurrencySwitch />
        </div>
        <p className="mt-6 inline-block rounded-full border border-warning/40 px-3 py-1 text-xs text-warning">{t("placeholder")}</p>
        <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-3">
          {PLANS.map((plan, i) => {
            const popular = plan.popular === true;
            return (
              <Reveal key={plan.key} delay={i * 0.1} className={cn(PANEL, "relative flex flex-col p-8", popular && "on-brand border-nelum bg-nelum text-rice lg:-translate-y-4")}>
                {popular && <p className="absolute -top-3 left-8 rounded-full border border-nelum bg-petal px-3 py-1 text-sm font-semibold text-plum">{t("popular")}</p>}
                <p className="font-heading text-3xl">{t(`plans.${plan.key}.name`)}</p>
                <p className={cn("mt-1 text-sm", popular ? "text-rice" : "text-muted-foreground")}>{t(`plans.${plan.key}.desc`)}</p>
                <p className="mt-8 flex items-baseline gap-2">
                  <span className="relative inline-block overflow-hidden font-heading text-4xl">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span key={currency} className="block" initial={{ y: "100%", opacity: 0 }} animate={{ y: "0%", opacity: 1 }} exit={{ y: "-100%", opacity: 0 }} transition={{ duration: 0.45, ease: EASE }}>
                        {money.format(plan[currency])}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                  <span className={cn("text-xs", popular ? "text-rice" : "text-muted-foreground")}>{t("perEvent")}</span>
                </p>
                <ul className="mt-8 flex-1 space-y-3 text-sm">
                  <li className="flex gap-3 font-semibold">
                    <Petal className={popular ? "text-flame" : "text-primary"} />
                    {plan.households === null ? t("unlimited") : t("upTo", { count: plan.households })}
                  </li>
                  {(plan.base ? [t(plan.features.length ? "everythingAnd" : "everything", { plan: t(`plans.${plans[plan.base].key}.name`) })] : INCLUDED.map((f) => t(`included.${f}`)))
                    .concat(plan.features.map((f) => t(`features.${f}`)))
                    .map((line) => (
                      <li key={line} className="flex gap-3">
                        <Petal className={popular ? "text-flame" : "text-primary"} />
                        {line}
                      </li>
                    ))}
                </ul>
                <Link
                  // The chosen plan rides through sign-up and is stored on the account.
                  href={`/register?plan=${plan.key}`}
                  className={cn(
                    "btn btn-xl mt-10", popular ? "btn-inverse" : "btn-secondary",
                  )}
                >
                  {t("cta", { plan: t(`plans.${plan.key}.name`) })}
                </Link>
              </Reveal>
            );
          })}
        </div>
        <p className="mt-10 text-center text-sm text-muted-foreground">{t("methods")}</p>
      </div>
    </section>
  );
}

const STORIES = ["s1", "s2", "s3"] as const;

export function Stories() {
  const t = useTranslations("marketing.stories");
  return (
    <section aria-labelledby="stories-title" className="mx-auto grid grid-cols-[minmax(0,1fr)] max-w-7xl gap-14 px-5 py-28 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:py-36">
      <div>
        <h2 id="stories-title" className="font-heading text-display text-foreground">
          <MaskedLines lines={[t("title")]} />
        </h2>
        <Reveal delay={0.1} className={cn(PANEL, "mt-10 overflow-hidden p-2")}>
          <Image src="/home/poruwa.jpg" alt={t("imageAlt")} width={1050} height={1400} sizes="(min-width: 1024px) 30vw, 90vw" className="h-auto w-full" />
        </Reveal>
      </div>
      <ul className="space-y-6 self-center">
        {STORIES.map((key, i) => (
          <li key={key}>
            <Reveal delay={i * 0.1} className={cn(PANEL, "p-8")}>
              <p className="mb-4 inline-block rounded-full border border-warning/40 px-2.5 py-0.5 text-sm text-warning">{t("placeholder")}</p>
              <blockquote className="font-heading text-2xl text-foreground">“{t(`items.${key}.quote`)}”</blockquote>
              <p className="mt-5 text-sm font-medium text-foreground">{t(`items.${key}.names`)}</p>
              <p className="text-xs text-muted-foreground">{t(`items.${key}.where`)}</p>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

const FAQ = ["occasions", "account", "cost", "whatsapp", "languages", "change", "abroad", "privacy", "print"] as const;

export function Faq() {
  const t = useTranslations("marketing.faq");
  const [open, setOpen] = useState<string | null>(FAQ[0]);
  return (
    <section id="faq" aria-labelledby="faq-title" className="mx-auto max-w-4xl scroll-mt-20 px-5 py-28 md:px-8 lg:py-36">
      <h2 id="faq-title" className="font-heading text-display text-foreground">
        <MaskedLines lines={[t("title")]} />
      </h2>
      <div className="mt-12 border-t border-border">
        {FAQ.map((key) => {
          const isOpen = open === key;
          return (
            <div key={key} className="border-b border-border">
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${key}`}
                  onClick={() => setOpen(isOpen ? null : key)}
                  className="flex w-full items-center justify-between gap-6 py-6 text-left font-heading text-2xl text-foreground"
                >
                  {t(`${key}.q`)}
                  <motion.span aria-hidden animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: 0.35, ease: EASE }} className="text-2xl text-primary">
                    +
                  </motion.span>
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={`faq-${key}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.45, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <p className="pb-6 leading-relaxed text-muted-foreground">{t(`${key}.a`)}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** A petal for a bullet. */
function Petal({ className }: { className?: string }) {
  return (
    <svg viewBox="-24 -78 48 80" aria-hidden className={cn("mt-0.5 h-4 w-2.5 shrink-0", className)}>
      <path d={petalPath(76, 22)} fill="currentColor" />
    </svg>
  );
}

export function ClosingCta() {
  const t = useTranslations("marketing.cta");
  const nav = useTranslations("marketing.nav");
  const signedIn = useSignedIn();
  return (
    // Petals all round, a few of them lit; the words sit on plain pink.
    <section aria-labelledby="cta-title" className="on-brand bg-nelum bg-[url(/brand/petals.svg)] px-5 py-14 text-rice md:px-8 lg:py-20">
      <div className="mx-auto max-w-4xl rounded-[2.5rem] bg-nelum px-6 py-14 text-center md:px-12 lg:py-20">
        <h2 id="cta-title" className="font-heading text-display">
          <MaskedLines lines={[t("title")]} />
        </h2>
        <Reveal delay={0.1}>
          <p className="mx-auto mt-6 max-w-xl text-lg">{t("body")}</p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
            <Link href={signedIn ? "/dashboard" : "/register"} className="btn btn-inverse btn-xl px-7 text-lg font-bold">
              {signedIn ? nav("dashboard") : t("start")}
            </Link>
            {!signedIn && (
              <Link href="/login" className="inline-flex min-h-11 items-center font-medium underline decoration-petal/60 underline-offset-[6px] hover:decoration-rice">
                {t("signIn")}
              </Link>
            )}
          </div>
          <p className="mt-7 text-sm">{t("free")}</p>
        </Reveal>
      </div>
    </section>
  );
}
