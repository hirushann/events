"use client";

import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { CEREMONIES, type CeremonyKey } from "./ceremonies";
import { EASE, Eyebrow, MaskedLines, PAPER, Reveal } from "./motion-kit";

export function CeremonySwitcher() {
  const t = useTranslations("marketing.ceremonies");
  const [active, setActive] = useState<CeremonyKey>("poruwa");
  const ceremony = CEREMONIES.find((c) => c.key === active)!;

  return (
    <section aria-labelledby="ceremonies-title" className="bg-ceylon text-alabaster">
      <div className="mx-auto grid max-w-7xl gap-14 px-5 py-28 md:px-8 lg:grid-cols-[1fr_1.1fr] lg:py-36">
        <div>
          <Eyebrow>{t("eyebrow")}</Eyebrow>
          <h2 id="ceremonies-title" className="mt-4 font-display text-[clamp(2.4rem,5vw,4.4rem)] leading-[1] font-medium">
            <MaskedLines lines={[t("title")]} />
          </h2>
          <Reveal delay={0.1}>
            <p className="mt-6 max-w-lg font-atelier text-lg leading-relaxed text-alabaster/75">{t("body")}</p>
          </Reveal>
        </div>

        <div>
          <div role="tablist" aria-label={t("tabsLabel")} className="inline-flex flex-wrap gap-1 rounded-full border border-brass/40 p-1">
            {CEREMONIES.map(({ key }) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`ceremony-tab-${key}`}
                aria-selected={active === key}
                aria-controls="ceremony-panel"
                onClick={() => setActive(key)}
                className={cn("relative rounded-full px-5 py-2 font-atelier text-sm transition-colors", active === key ? "text-ink" : "text-alabaster/75 hover:text-alabaster")}
              >
                {active === key && <motion.span layoutId="ceremony-pill" className="absolute inset-0 rounded-full bg-paper" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                <span className="relative">{t(`${key}.name`)}</span>
              </button>
            ))}
          </div>

          <div id="ceremony-panel" role="tabpanel" aria-labelledby={`ceremony-tab-${active}`} className={cn(PAPER, "mt-8 overflow-hidden rounded-sm p-8 text-ink md:p-10")}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                <p className="font-display text-4xl font-medium">{t(`${active}.name`)}</p>
                <dl className="mt-8 grid gap-6 sm:grid-cols-2">
                  <Detail term={t("when")} value={t(`${active}.when`)} />
                  <Detail term={t("venue")} value={t(`${active}.venue`)} />
                  <Detail term={t("coords")} value={ceremony.coords} />
                  <Detail term={t("dress")} value={t(`${active}.dress`)} />
                </dl>
              </motion.div>
            </AnimatePresence>
            {/* The swatches stay mounted so their colours morph from one ceremony to the next. */}
            <div className="mt-8 flex gap-3" aria-hidden>
              {ceremony.palette.map((hex, i) => (
                <motion.span key={i} className="h-12 flex-1 rounded-sm border border-ink/10" animate={{ backgroundColor: hex }} transition={{ duration: 0.6, ease: EASE }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Detail({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="font-atelier text-[0.65rem] font-medium tracking-[0.22em] text-brass uppercase">{term}</dt>
      <dd className="mt-1 font-atelier text-sm leading-relaxed text-ink">{value}</dd>
    </div>
  );
}
