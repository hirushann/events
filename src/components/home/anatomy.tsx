"use client";

import { animate, motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CEREMONIES } from "./ceremonies";
import { InviteFace, WaxSeal } from "./invite-card";
import { Eyebrow, MaskedLines, PAPER } from "./motion-kit";

const LAYERS = ["cover", "timeline", "venue", "rsvp"] as const;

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
    <section id="anatomy" ref={ref} aria-labelledby="anatomy-title" className="relative h-[190vh] bg-paper/60">
      <div className="sticky top-0 flex h-svh items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 md:px-8 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <Eyebrow>{t("eyebrow")}</Eyebrow>
            <h2 id="anatomy-title" className="mt-4 font-display text-[clamp(2.2rem,4.5vw,4rem)] leading-[1] font-medium text-ink">
              <MaskedLines lines={[t("title")]} />
            </h2>
            <ol className="mt-8 hidden space-y-1 sm:block">
              {LAYERS.map((key, i) => (
                <li key={key} className="relative py-3 pl-6">
                  <span aria-hidden className={cn("absolute top-0 bottom-0 left-0 w-px transition-colors duration-500", i === active ? "bg-ceylon" : "bg-brass/30")} />
                  <button
                    type="button"
                    onClick={() => show(i)}
                    aria-current={i === active ? "step" : undefined}
                    className={cn("block text-left font-display text-2xl transition-colors duration-500 hover:text-ink", i === active ? "text-ink" : "text-stone/50")}
                  >
                    {t(`${key}.title`)}
                  </button>
                  <motion.p
                    initial={false}
                    animate={{ opacity: i === active ? 1 : 0, height: i === active ? "auto" : 0 }}
                    className="overflow-hidden font-atelier text-sm leading-relaxed text-stone"
                  >
                    {t(`${key}.body`)}
                  </motion.p>
                </li>
              ))}
            </ol>
            {/* Phones: just the current layer's caption. */}
            <p className="mt-6 font-display text-xl text-ink sm:hidden">{t(`${LAYERS[active]}.title`)}</p>
            <div className="mt-3 flex gap-2 sm:hidden">
              {LAYERS.map((key, i) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => show(i)}
                  aria-label={t(`${key}.title`)}
                  aria-current={i === active ? "step" : undefined}
                  className={cn("grid size-11 place-items-center rounded-full border font-atelier text-sm", i === active ? "border-ceylon bg-ceylon text-alabaster" : "border-brass/50 text-stone")}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <p className="mt-6 hidden font-atelier text-[0.68rem] tracking-[0.28em] text-stone/70 uppercase lg:block">{t("hint")} ↓</p>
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
    <motion.div style={{ y, rotate, opacity, zIndex: n - index }} className={cn(PAPER, "absolute inset-0 overflow-hidden rounded-sm text-[15px]")}>
      {children}
    </motion.div>
  );
}

function LayerFace({ layer }: { layer: (typeof LAYERS)[number] }) {
  const t = useTranslations("marketing.anatomy");
  const c = useTranslations("marketing.card");
  const cer = useTranslations("marketing.ceremonies");
  if (layer === "cover")
    return (
      <div className="relative h-full">
        <InviteFace
          together={c("together")}
          names={c("sampleNames")}
          request={c("request")}
          date={c("sampleDate")}
          nekath={c("nekath", { time: c("sampleTime") })}
          venue={c("sampleVenue")}
        />
        <WaxSeal letters="A&D" className="absolute bottom-6 left-1/2 size-14 -translate-x-1/2 text-xs" />
      </div>
    );
  if (layer === "timeline")
    return (
      <div className="flex h-full flex-col justify-center gap-6 bg-[#f6f1e8] p-8">
        <Eyebrow>{t("timeline.title")}</Eyebrow>
        <ol className="space-y-5 border-l border-brass/50 pl-5">
          {CEREMONIES.map(({ key }) => (
            <li key={key} className="relative">
              <span aria-hidden className="absolute top-2 -left-[1.6rem] size-2 rounded-full bg-brass" />
              <p className="font-display text-xl text-ink">{cer(`${key}.name`)}</p>
              <p className="font-atelier text-xs text-stone">{cer(`${key}.when`)}</p>
            </li>
          ))}
        </ol>
      </div>
    );
  if (layer === "venue")
    return (
      <div className="flex h-full flex-col bg-[#f6f1e8]">
        <div className="relative flex-1 overflow-hidden bg-[#e7e2d6]">
          {/* A drawn map: roads, the coast and a pin. */}
          <svg viewBox="0 0 300 200" className="absolute inset-0 size-full" aria-hidden>
            <path d="M0 150C60 140 90 170 150 160s110-40 150-30v70H0Z" fill="#c9d8d2" />
            <path d="M20 0 90 200M0 60h300M160 0l-30 200M240 0l20 200" stroke="#faf8f5" strokeWidth="6" fill="none" />
            <circle cx="140" cy="88" r="22" fill="#143d32" opacity="0.12" />
          </svg>
          <div className="absolute top-[44%] left-[46.5%] -translate-x-1/2 -translate-y-full">
            <svg width="26" height="34" viewBox="0 0 26 34" aria-hidden>
              <path d="M13 34S0 20 0 13a13 13 0 0 1 26 0c0 7-13 21-13 21Z" fill="#9e472a" />
              <circle cx="13" cy="13" r="5" fill="#faf8f5" />
            </svg>
          </div>
        </div>
        <div className="space-y-3 p-6">
          <p className="font-display text-xl text-ink">{cer("poruwa.venue")}</p>
          <p className="font-atelier text-xs text-stone">{CEREMONIES[0].coords}</p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-atelier text-[0.65rem] tracking-[0.18em] text-stone uppercase">{t("dressCode")}</span>
              {CEREMONIES[0].palette.map((hex) => (
                <span key={hex} className="size-4 rounded-full border border-ink/10" style={{ background: hex }} />
              ))}
            </div>
            <span className="font-atelier text-xs font-medium text-ceylon">{t("mapsCta")} →</span>
          </div>
        </div>
      </div>
    );
  return (
    <div className="flex h-full flex-col justify-center gap-5 bg-alabaster p-8 text-center">
      <p className="font-display text-3xl text-ink">{t("attend")}</p>
      <p className="font-atelier text-xs tracking-[0.18em] text-stone uppercase">{cer("poruwa.name")}</p>
      <span className="rounded-full bg-ceylon py-3 font-atelier text-sm font-medium text-alabaster">{t("accept")}</span>
      <span className="rounded-full border border-ink/20 py-3 font-atelier text-sm text-ink">{t("decline")}</span>
      <p className="font-atelier text-xs text-stone">
        {t("guests")}: <span className="font-semibold text-ink">2</span>
      </p>
    </div>
  );
}
