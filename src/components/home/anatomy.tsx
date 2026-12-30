"use client";

import { animate, motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { InviteFace, WaxSeal } from "./invite-card";
import { MaskedLines, PANEL } from "./motion-kit";

const LAYERS = ["cover", "timeline", "venue", "rsvp"] as const;
// The sample is one wedding taken apart: its functions, and the first one's venue and colours.
const FUNCTIONS = ["poruwa", "reception", "homecoming"] as const;
const VENUE = { coords: "6.8389° N, 79.8636° E", palette: ["#f4ead7", "#b69658", "#9e472a"] };

/** Sticky section: scrolling peels the invitation's layers off one by one. */
export function Anatomy() {
  const t = useTranslations("marketing.anatomy");
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setActive(Math.min(LAYERS.length - 1, Math.floor(v * LAYERS.length))));
  // A click on a layer's name scrolls to the point where that layer is on top.
  const show = (index: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = top + span * ((index + 0.04) / LAYERS.length);
    if (calm) return window.scrollTo(0, target);
    // Driven here, not with the browser's smooth scroll: that one stops short when the captions change height on the way.
    animate(window.scrollY, target, { duration: 0.7, ease: [0.22, 1, 0.36, 1], onUpdate: (y) => window.scrollTo(0, y) });
  };

  return (
    <section id="anatomy" ref={ref} aria-labelledby="anatomy-title" className="relative h-[190vh] bg-white">
      <div className="sticky top-0 flex h-svh items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 md:px-8 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 id="anatomy-title" className="font-heading text-display text-foreground">
              <MaskedLines lines={[t("title")]} />
            </h2>
            <ol className="mt-8 hidden space-y-1 sm:block">
              {LAYERS.map((key, i) => (
                <li key={key} className="relative py-3 pl-6">
                  <span aria-hidden className={cn("absolute top-0 bottom-0 left-0 w-px transition-colors duration-500", i === active ? "bg-primary" : "bg-border")} />
                  <button
                    type="button"
                    onClick={() => show(i)}
                    aria-current={i === active ? "step" : undefined}
                    className={cn("block text-left font-heading text-2xl transition-colors duration-500 hover:text-foreground", i === active ? "text-foreground" : "text-muted-foreground")}
                  >
                    {t(`${key}.title`)}
                  </button>
                  <motion.p
                    initial={false}
                    animate={{ opacity: i === active ? 1 : 0, height: i === active ? "auto" : 0 }}
                    className="overflow-hidden text-sm leading-relaxed text-muted-foreground"
                  >
                    {t(`${key}.body`)}
                  </motion.p>
                </li>
              ))}
            </ol>
            {/* Phones: just the current layer's caption. */}
            <p className="mt-6 font-heading text-xl text-foreground sm:hidden">{t(`${LAYERS[active]}.title`)}</p>
            <div className="mt-3 flex gap-2 sm:hidden">
              {LAYERS.map((key, i) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => show(i)}
                  aria-label={t(`${key}.title`)}
                  aria-current={i === active ? "step" : undefined}
                  className={cn("grid size-11 place-items-center rounded-full border text-sm", i === active ? "border-primary bg-primary text-primary-foreground" : "border-edge text-muted-foreground")}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <p className="mt-6 hidden text-sm text-muted-foreground lg:block">{t("hint")} ↓</p>
          </div>

          <div className="relative mx-auto aspect-[4/5] w-[min(78vw,24rem)]">
            {LAYERS.map((key, i) => (
              <Layer key={key} index={i} progress={scrollYProgress}>
                <LayerFace layer={key} />
              </Layer>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Layer({ index, progress, children }: { index: number; progress: MotionValue<number>; children: ReactNode }) {
  const n = LAYERS.length;
  const start = index / n;
  const end = (index + 0.85) / n;
  const last = index === n - 1;
  // Each layer except the last lifts away (up and aside) during its quarter of the scroll.
  const y = useTransform(progress, [start, end], ["0%", last ? "0%" : "-120%"]);
  const rotate = useTransform(progress, [start, end], [0, last ? 0 : index % 2 ? 8 : -8]);
  // Stays opaque until it is mostly clear of the stack, so the next layer never shows through it.
  const opacity = useTransform(progress, [start + (end - start) * 0.6, end], [1, last ? 1 : 0]);
  return (
    <motion.div style={{ y, rotate, opacity, zIndex: n - index }} className={cn(PANEL, "absolute inset-0 overflow-hidden text-[15px]")}>
      {children}
    </motion.div>
  );
}

function LayerFace({ layer }: { layer: (typeof LAYERS)[number] }) {
  const t = useTranslations("marketing.anatomy");
  const c = useTranslations("marketing.card");
  if (layer === "cover")
    return (
      <div className="relative h-full">
        <InviteFace
          together={c("together")}
          names={c("sampleNames")}
          request={c("request")}
          date={c("sampleDate")}
          pill={c("nekath", { time: c("sampleTime") })}
          venue={c("sampleVenue")}
        />
        <WaxSeal letters="A&D" className="absolute bottom-2.5 left-1/2 size-11 -translate-x-1/2 text-xs sm:bottom-6 sm:size-14" />
      </div>
    );
  if (layer === "timeline")
    return (
      <div className="flex h-full flex-col justify-center gap-6 bg-white p-8">
        <p className="text-sm font-medium text-muted-foreground">{t("timeline.title")}</p>
        <ol className="space-y-5 border-l border-edge pl-5">
          {FUNCTIONS.map((key) => (
            <li key={key} className="relative">
              <span aria-hidden className="absolute top-2 -left-[1.6rem] size-2 rounded-full bg-primary" />
              <p className="font-heading text-xl text-foreground">{t(`functions.${key}.name`)}</p>
              <p className="text-xs text-muted-foreground">{t(`functions.${key}.when`)}</p>
            </li>
          ))}
        </ol>
      </div>
    );
  if (layer === "venue")
    return (
      <div className="flex h-full flex-col bg-white">
        <div className="relative flex-1 overflow-hidden bg-[#efe9ee]">
          {/* A drawn map: roads, the coast and a pin. */}
          <svg viewBox="0 0 300 200" className="absolute inset-0 size-full" aria-hidden>
            <path d="M0 150C60 140 90 170 150 160s110-40 150-30v70H0Z" fill="#c9d8d2" />
            <path d="M20 0 90 200M0 60h300M160 0l-30 200M240 0l20 200" stroke="#fff" strokeWidth="6" fill="none" />
            <circle cx="140" cy="88" r="22" fill="#3b0f2b" opacity="0.12" />
          </svg>
          <div className="absolute top-[44%] left-[46.5%] -translate-x-1/2 -translate-y-full">
            <svg width="26" height="34" viewBox="0 0 26 34" aria-hidden>
              <path d="M13 34S0 20 0 13a13 13 0 0 1 26 0c0 7-13 21-13 21Z" fill="#c81e5b" />
              <circle cx="13" cy="13" r="5" fill="#fff" />
            </svg>
          </div>
        </div>
        <div className="space-y-3 p-6">
          <p className="font-heading text-xl text-foreground">{t("venueName")}</p>
          <p className="text-xs text-muted-foreground">{VENUE.coords}</p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">{t("dressCode")}</span>
              {VENUE.palette.map((hex) => (
                <span key={hex} className="size-4 rounded-full border border-plum/10" style={{ background: hex }} />
              ))}
            </div>
            <span className="text-xs font-medium text-primary">{t("mapsCta")} →</span>
          </div>
        </div>
      </div>
    );
  return (
    <div className="flex h-full flex-col justify-center gap-5 bg-card p-8 text-center">
      <p className="font-heading text-3xl text-foreground">{t("attend")}</p>
      <p className="text-sm text-muted-foreground">{t("functions.poruwa.name")}</p>
      <span className="rounded-full bg-primary py-3 text-sm font-medium text-primary-foreground">{t("accept")}</span>
      <span className="rounded-full border border-edge py-3 text-sm text-foreground">{t("decline")}</span>
      <p className="text-xs text-muted-foreground">
        {t("guests")}: <span className="font-semibold text-foreground">2</span>
      </p>
    </div>
  );
}
