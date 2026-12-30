"use client";

import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { OCCASIONS, type OccasionKey } from "./occasions";
import { EASE, MaskedLines, PANEL, Reveal } from "./motion-kit";

// Every occasion the app handles, each with its own functions, time, venue and dress code: the page's answer to
// "is this only for weddings?".
export function OccasionSwitcher() {
  const t = useTranslations("marketing.occasions");
  const [active, setActive] = useState<OccasionKey>("wedding");
  const occasion = OCCASIONS.find((o) => o.key === active)!;

  return (
    <section aria-labelledby="occasions-title" className="on-brand bg-plum text-rice">
      <div className="mx-auto grid grid-cols-[minmax(0,1fr)] max-w-7xl gap-14 px-5 py-28 md:px-8 lg:grid-cols-[1fr_1.1fr] lg:py-36">
        <div>
          <h2 id="occasions-title" className="font-heading text-display">
            <MaskedLines lines={[t("title")]} />
          </h2>
          <Reveal delay={0.1}>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-petal">{t("body")}</p>
          </Reveal>
        </div>

        <div>
          <div role="tablist" aria-label={t("tabsLabel")} className="inline-flex flex-wrap gap-1 rounded-[1.6rem] border border-petal/40 p-1">
            {OCCASIONS.map(({ key }) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`occasion-tab-${key}`}
                aria-selected={active === key}
                aria-controls="occasion-panel"
                onClick={() => setActive(key)}
                className={cn("relative rounded-full px-5 py-2 text-sm transition-colors", active === key ? "font-semibold text-plum" : "text-petal hover:text-rice")}
              >
                {active === key && <motion.span layoutId="occasion-pill" className="absolute inset-0 rounded-full bg-petal" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                <span className="relative">{t(`items.${key}.name`)}</span>
              </button>
            ))}
          </div>

          <div id="occasion-panel" role="tabpanel" aria-labelledby={`occasion-tab-${active}`} className={cn(PANEL, "mt-8 overflow-hidden p-8 text-foreground md:p-10")}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                <p className="font-heading text-4xl">{t(`items.${active}.name`)}</p>
                <dl className="mt-8 grid gap-6 sm:grid-cols-2">
                  <Detail term={t("functions")} value={t(`items.${active}.functions`)} />
                  <Detail term={t("when")} value={t(`items.${active}.when`)} />
                  <Detail term={t("venue")} value={t(`items.${active}.venue`)} />
                  <Detail term={t("dress")} value={t(`items.${active}.dress`)} />
                </dl>
              </motion.div>
            </AnimatePresence>
            {/* The swatches stay mounted so their colours morph from one occasion to the next. */}
            <div className="mt-8 flex gap-3" aria-hidden>
              {occasion.palette.map((hex, i) => (
                <motion.span key={i} className="h-12 flex-1 rounded-sm border border-plum/10" animate={{ backgroundColor: hex }} transition={{ duration: 0.6, ease: EASE }} />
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
      <dt className="text-sm font-medium text-flame-deep">{term}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-foreground">{value}</dd>
    </div>
  );
}
