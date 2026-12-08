"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EASE, Eyebrow, MaskedLines, PAPER, Reveal } from "./motion-kit";

export const SUITE_FILTERS = ["kandyan", "chapel", "coastal", "muhurtham", "minimal"] as const;
export type SuiteCategory = (typeof SUITE_FILTERS)[number];
/** One real template, rendered on the server at two sizes. */
export type Suite = { key: string; name: string; category: SuiteCategory; thumb: ReactNode; large: ReactNode };

export function HeritageSuites({ suites }: { suites: Suite[] }) {
  const t = useTranslations("marketing.suites");
  const [filter, setFilter] = useState<"all" | SuiteCategory>("all");
  const [open, setOpen] = useState<Suite | null>(null);
  const shown = filter === "all" ? suites : suites.filter((s) => s.category === filter);

  return (
    <section id="suites" aria-labelledby="suites-title" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-28 md:px-8 lg:py-36">
      <div className="flex flex-wrap items-end justify-between gap-8">
        <div className="max-w-2xl">
          <Eyebrow>{t("eyebrow")}</Eyebrow>
          <h2 id="suites-title" className="mt-4 font-display text-[clamp(2.4rem,5vw,4.4rem)] leading-[1] font-medium text-ink">
            <MaskedLines lines={[t("title")]} />
          </h2>
          <Reveal delay={0.1}>
            <p className="mt-6 font-atelier text-lg text-stone">{t("body")}</p>
          </Reveal>
        </div>
        <div role="group" aria-label={t("filtersLabel")} className="flex flex-wrap gap-x-6 gap-y-2 font-atelier text-sm">
          {/* Only the filters that have a template behind them. */}
          {(["all", ...SUITE_FILTERS.filter((f) => suites.some((x) => x.category === f))] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn("relative pb-1.5 transition-colors", filter === f ? "text-ink" : "text-stone hover:text-ink")}>
              {t(`filters.${f}`)}
              {filter === f && <motion.span layoutId="suite-filter" className="absolute inset-x-0 bottom-0 h-px bg-brass" />}
            </button>
          ))}
        </div>
      </div>

      <motion.ul layout className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((suite) => (
            <motion.li
              key={suite.key}
              layout
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <button type="button" onClick={() => setOpen(suite)} aria-label={t("inspect", { name: suite.name })} className="group block w-full text-left">
                <motion.div layoutId={`suite-${suite.key}`} className={cn(PAPER, "overflow-hidden rounded-sm transition-transform duration-500 group-hover:-translate-y-1")}>
                  {suite.thumb}
                </motion.div>
                <p className="mt-4 font-display text-xl text-ink">{suite.name}</p>
                <p className="font-atelier text-[0.65rem] tracking-[0.2em] text-stone uppercase">{t(`filters.${suite.category}`)}</p>
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>

      <AnimatePresence>{open && <SuiteDrawer suite={open} onClose={() => setOpen(null)} />}</AnimatePresence>
    </section>
  );
}

function SuiteDrawer({ suite, onClose }: { suite: Suite; onClose: () => void }) {
  const t = useTranslations("marketing.suites");
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby="suite-drawer-title">
      <motion.div className="absolute inset-0 bg-ink/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <div className="relative flex max-h-[92svh] w-full max-w-3xl flex-col items-center gap-8 overflow-auto rounded-sm bg-alabaster p-6 md:flex-row md:p-10">
        <motion.div layoutId={`suite-${suite.key}`} className={cn(PAPER, "shrink-0 overflow-hidden rounded-sm")}>
          {suite.large}
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.15 }} className="space-y-4">
          <Eyebrow>{t(`filters.${suite.category}`)}</Eyebrow>
          <p id="suite-drawer-title" className="font-display text-4xl text-ink">
            {suite.name}
          </p>
          <p className="font-atelier text-stone">{t("body")}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/register" className="rounded-full bg-ceylon px-6 py-3 font-atelier text-sm font-medium text-alabaster hover:bg-ink">
              {t("use")}
            </Link>
            <button ref={close} type="button" onClick={onClose} className="rounded-full border border-ink/30 px-6 py-3 font-atelier text-sm text-ink hover:border-ink">
              {t("close")}
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
