"use client";

import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import Image from "next/image";
import { PAID_PLANS, PLAN_INFO } from "@/lib/plans";
import { PondCanvas } from "./pond-canvas";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { CurrencySwitch } from "./atelier-header";
import { EASE, Eyebrow, MaskedLines, PAPER, Reveal, useCurrency, useSignedIn } from "./motion-kit";

// The plainer sections: process, pricing, stories, questions, closing call.

const STEPS = ["design", "share", "rsvp"] as const;

export function Process() {
  const t = useTranslations("marketing");
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.75", "end 0.6"] });
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  return (
    <section id="process" ref={ref} aria-labelledby="process-title" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-28 md:px-8 lg:py-36">
      <Eyebrow>{t("process.eyebrow")}</Eyebrow>
      <h2 id="process-title" className="mt-4 max-w-3xl font-display text-[clamp(2.4rem,5vw,4.4rem)] leading-[1] font-medium text-ink">
        <MaskedLines lines={[t("process.title")]} />
      </h2>
      <div className="relative mt-16">
        <div aria-hidden className="h-px bg-brass/25" />
        <motion.div aria-hidden style={{ scaleX }} className="absolute inset-x-0 top-0 h-px origin-left bg-ceylon" />
        <ol className="grid gap-12 pt-10 md:grid-cols-3">
          {STEPS.map((key, i) => (
            <li key={key}>
              <Reveal delay={i * 0.12}>
                <p className="font-display text-6xl text-brass italic">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-4 font-display text-2xl text-ink">{t(`steps.${key}.title`)}</h3>
                <p className="mt-3 font-atelier leading-relaxed text-stone">{t(`steps.${key}.body`)}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// Prices and limits live in src/lib/plans.ts, shared with checkout.
const PLANS = PAID_PLANS.map((plan) => PLAN_INFO[plan]);
const INCLUDED = ["i1", "i2", "i3", "i4"] as const;

export function Pricing() {
  const t = useTranslations("marketing.pricing");
  const { currency } = useCurrency();
  const money = new Intl.NumberFormat("en-LK", { style: "currency", currency, maximumFractionDigits: 0 });
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20 bg-paper/60">
      <div className="mx-auto max-w-7xl px-5 py-28 md:px-8 lg:py-36">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <Eyebrow>{t("eyebrow")}</Eyebrow>
            <h2 id="pricing-title" className="mt-4 font-display text-[clamp(2.4rem,5vw,4.4rem)] leading-[1] font-medium text-ink">
              <MaskedLines lines={[t("title")]} />
            </h2>
            <p className="mt-6 font-atelier text-lg text-stone">{t("body")}</p>
            <p className="mt-4 font-display text-2xl text-ceylon italic">{t("free")}</p>
          </div>
          <CurrencySwitch />
        </div>
        <p className="mt-6 inline-block rounded-full border border-cinnamon/40 px-3 py-1 font-atelier text-xs text-cinnamon">{t("placeholder")}</p>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan, i) => {
            const popular = plan.popular === true;
            return (
              <Reveal key={plan.key} delay={i * 0.1} className={cn(PAPER, "relative flex flex-col rounded-sm p-8", popular && "bg-ceylon text-alabaster lg:-translate-y-4")}>
                {popular && <p className="absolute -top-3 left-8 rounded-full bg-brass px-3 py-1 font-atelier text-[0.62rem] font-semibold tracking-[0.2em] text-ink uppercase">{t("popular")}</p>}
                <p className="font-display text-3xl">{t(`plans.${plan.key}.name`)}</p>
                <p className={cn("mt-1 font-atelier text-sm", popular ? "text-alabaster/70" : "text-stone")}>{t(`plans.${plan.key}.desc`)}</p>
                <p className="mt-8 flex items-baseline gap-2">
                  <span className="relative inline-block overflow-hidden font-display text-5xl">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span key={currency} className="block" initial={{ y: "100%", opacity: 0 }} animate={{ y: "0%", opacity: 1 }} exit={{ y: "-100%", opacity: 0 }} transition={{ duration: 0.45, ease: EASE }}>
                        {money.format(plan[currency])}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                  <span className={cn("font-atelier text-xs", popular ? "text-alabaster/70" : "text-stone")}>{t("perEvent")}</span>
                </p>
                {/* Every plan has every feature: the household limit is the only difference (src/lib/plans.ts). */}
                <ul className="mt-8 flex-1 space-y-3 font-atelier text-sm">
                  <li className="flex gap-3 font-semibold">
                    <span aria-hidden className="text-brass">
                      ✦
                    </span>
                    {plan.households === null ? t("unlimited") : t("upTo", { count: plan.households })}
                  </li>
                  {INCLUDED.map((f) => (
                    <li key={f} className="flex gap-3">
                      <span aria-hidden className="text-brass">
                        ✦
                      </span>
                      {t(`included.${f}`)}
                    </li>
                  ))}
                </ul>
                <Link
                  // The chosen plan rides through sign-up and is stored on the account.
                  href={`/register?plan=${plan.key}`}
                  className={cn(
                    "mt-10 rounded-full py-3 text-center font-atelier text-sm font-medium transition-colors",
                    popular ? "bg-alabaster text-ink hover:bg-brass" : "border border-ink text-ink hover:bg-ink hover:text-alabaster",
                  )}
                >
                  {t("cta", { plan: t(`plans.${plan.key}.name`) })}
                </Link>
              </Reveal>
            );
          })}
        </div>
        <p className="mt-10 text-center font-atelier text-sm text-stone">{t("methods")}</p>
      </div>
    </section>
  );
}

const STORIES = ["s1", "s2", "s3"] as const;

export function Stories() {
  const t = useTranslations("marketing.stories");
  return (
    <section aria-labelledby="stories-title" className="mx-auto grid max-w-7xl gap-14 px-5 py-28 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:py-36">
      <div>
        <Eyebrow>{t("eyebrow")}</Eyebrow>
        <h2 id="stories-title" className="mt-4 font-display text-[clamp(2.4rem,5vw,4.4rem)] leading-[1] font-medium text-ink">
          <MaskedLines lines={[t("title")]} />
        </h2>
        <Reveal delay={0.1} className={cn(PAPER, "mt-10 overflow-hidden rounded-sm p-2")}>
          <Image src="/home/poruwa.jpg" alt={t("imageAlt")} width={1050} height={1400} sizes="(min-width: 1024px) 30vw, 90vw" className="h-auto w-full" />
        </Reveal>
      </div>
      <ul className="space-y-6 self-center">
        {STORIES.map((key, i) => (
          <li key={key}>
            <Reveal delay={i * 0.1} className={cn(PAPER, "rounded-sm p-8")}>
              <p className="mb-4 inline-block rounded-full border border-cinnamon/40 px-2.5 py-0.5 font-atelier text-[0.62rem] tracking-[0.16em] text-cinnamon uppercase">{t("placeholder")}</p>
              <blockquote className="font-display text-2xl leading-snug text-ink italic">“{t(`items.${key}.quote`)}”</blockquote>
              <p className="mt-5 font-atelier text-sm font-medium text-ink">{t(`items.${key}.names`)}</p>
              <p className="font-atelier text-xs text-stone">{t(`items.${key}.where`)}</p>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

const FAQ = ["account", "cost", "whatsapp", "languages", "change", "abroad", "privacy", "print"] as const;

export function Faq() {
  const t = useTranslations("marketing.faq");
  const [open, setOpen] = useState<string | null>(FAQ[0]);
  return (
    <section id="faq" aria-labelledby="faq-title" className="mx-auto max-w-4xl scroll-mt-20 px-5 py-28 md:px-8 lg:py-36">
      <h2 id="faq-title" className="font-display text-[clamp(2.4rem,5vw,4.4rem)] leading-[1] font-medium text-ink">
        <MaskedLines lines={[t("title")]} />
      </h2>
      <div className="mt-12 border-t border-brass/40">
        {FAQ.map((key) => {
          const isOpen = open === key;
          return (
            <div key={key} className="border-b border-brass/40">
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${key}`}
                  onClick={() => setOpen(isOpen ? null : key)}
                  className="flex w-full items-center justify-between gap-6 py-6 text-left font-display text-2xl text-ink"
                >
                  {t(`${key}.q`)}
                  <motion.span aria-hidden animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: 0.35, ease: EASE }} className="font-atelier text-xl text-brass">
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
                    <p className="pb-6 font-atelier leading-relaxed text-stone">{t(`${key}.a`)}</p>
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

export function ClosingCta() {
  const t = useTranslations("marketing.cta");
  const nav = useTranslations("marketing.nav");
  const signedIn = useSignedIn();
  return (
    // The page ends where it began: on the water. The gradient shows until the scene draws, or without WebGL.
    <section aria-labelledby="cta-title" className="relative overflow-hidden bg-[linear-gradient(180deg,#030d0a,#123a2f_32%,#04130f)] text-alabaster">
      <PondCanvas className="absolute inset-0 size-full" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(3,13,10,0.72),rgba(3,13,10,0.3)_70%)]" />
      <div className="relative mx-auto max-w-5xl px-5 py-28 text-center md:px-8 lg:py-40">
        <h2 id="cta-title" className="font-display text-[clamp(2.6rem,6vw,5.4rem)] leading-[1] font-medium">
          <MaskedLines lines={[t("title")]} />
        </h2>
        <Reveal delay={0.1}>
          <p className="mx-auto mt-8 max-w-xl font-atelier text-lg text-alabaster/70">{t("body")}</p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-6">
            <Link href={signedIn ? "/dashboard" : "/register"} className="rounded-full bg-brass px-8 py-4 font-atelier text-sm font-semibold text-ink transition-colors hover:bg-alabaster">
              {signedIn ? nav("dashboard") : t("start")}
            </Link>
            {!signedIn && (
              <Link href="/login" className="font-atelier text-sm text-alabaster/80 underline underline-offset-[6px] hover:text-alabaster">
                {t("signIn")}
              </Link>
            )}
          </div>
          <p className="mt-8 font-atelier text-sm text-alabaster/70">{t("free")}</p>
        </Reveal>
      </div>
    </section>
  );
}
