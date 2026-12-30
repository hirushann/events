"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EASE, MaskedLines, PANEL, Reveal } from "./motion-kit";

/** One real template, rendered on the server at two sizes. `style` is the template's own (Template.style), named as in the app's gallery; `type`: the event it starts. */
export type Suite = { key: string; type: string; name: string; style: string; styleLabel: string; thumb: ReactNode; large: ReactNode };

export function Designs({ suites }: { suites: Suite[] }) {
  const t = useTranslations("marketing.suites");
  const [filter, setFilter] = useState("all");
  // The filters are the styles these templates have, in the order they appear.
  const styles = [...new Map(suites.map((s) => [s.style, s.styleLabel]))];
  const [open, setOpen] = useState<Suite | null>(null);
  const shown = filter === "all" ? suites : suites.filter((s) => s.style === filter);

  return (
    <section id="designs" aria-labelledby="suites-title" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-28 [contain-intrinsic-size:auto_900px] [content-visibility:auto] md:px-8 lg:py-36">
      <div className="flex flex-wrap items-end justify-between gap-8">
        <div className="max-w-2xl">
          <h2 id="suites-title" className="font-heading text-display text-foreground">
            <MaskedLines lines={[t("title")]} />
          </h2>
          <Reveal delay={0.1}>
            <p className="mt-6 text-lg text-muted-foreground">{t("body")}</p>
          </Reveal>
        </div>
        <div role="group" aria-label={t("filtersLabel")} className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {[["all", t("all")], ...styles].map(([f, label]) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn("tap relative pb-1.5 transition-colors", filter === f ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {label}
              {filter === f && <motion.span layoutId="suite-filter" className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />}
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
                <motion.div layoutId={`suite-${suite.key}`} className={cn(PANEL, "overflow-hidden transition-transform duration-500 group-hover:-translate-y-1")}>
                  {suite.thumb}
                </motion.div>
                <p className="mt-4 font-heading text-xl text-foreground">{suite.name}</p>
                <p className="text-sm text-muted-foreground">{suite.styleLabel}</p>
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
      <motion.div className="absolute inset-0 bg-plum/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <div className="relative flex max-h-[92svh] w-full max-w-3xl flex-col items-center gap-8 overflow-auto rounded-[1.25rem] bg-card p-6 md:flex-row md:p-10">
        <motion.div layoutId={`suite-${suite.key}`} className={cn(PANEL, "shrink-0 overflow-hidden")}>
          {suite.large}
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.15 }} className="space-y-4">
          <p className="text-sm font-medium text-muted-foreground">{suite.styleLabel}</p>
          <p id="suite-drawer-title" className="font-heading text-4xl text-foreground">
            {suite.name}
          </p>
          <p className="text-muted-foreground">{t("body")}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href={`/start?type=${suite.type}&tpl=${suite.key}`} className="btn btn-primary btn-xl">
              {t("use")}
            </Link>
            <button ref={close} type="button" onClick={onClose} className="btn btn-secondary btn-xl">
              {t("close")}
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
