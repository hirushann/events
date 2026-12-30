"use client";

import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { EASE, MaskedLines, PANEL, Reveal } from "./motion-kit";

const MEALS = ["rice", "veg", "child"] as const;
const TRACKS = ["traditional", "acoustic"] as const;
// Bar heights for the wave: a drum-like pulse for the traditional track, a softer swell for acoustic.
const WAVES: Record<(typeof TRACKS)[number], number[]> = {
  traditional: [0.9, 0.3, 0.7, 0.2, 1, 0.4, 0.8, 0.25, 0.95, 0.35, 0.7, 0.3, 0.85, 0.2],
  acoustic: [0.4, 0.55, 0.7, 0.8, 0.7, 0.6, 0.5, 0.6, 0.75, 0.85, 0.7, 0.55, 0.45, 0.5],
};

export function RsvpSimulator() {
  const t = useTranslations("marketing.rsvp");
  const [meal, setMeal] = useState<(typeof MEALS)[number]>("rice");
  const [count, setCount] = useState(2);
  const [note, setNote] = useState(t("noteDefault"));
  const [track, setTrack] = useState<(typeof TRACKS)[number]>("traditional");
  const [playing, setPlaying] = useState(false);
  const [sent, setSent] = useState(false);

  return (
    <section aria-labelledby="rsvp-title" className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-28 md:px-8 lg:grid-cols-[1fr_0.9fr] lg:py-36">
      <div>
        <h2 id="rsvp-title" className="font-heading text-display text-foreground">
          <MaskedLines lines={[t("title")]} />
        </h2>
        <Reveal delay={0.1}>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">{t("body")}</p>
        </Reveal>
      </div>

      <Reveal data-guest="" className={cn(PANEL, "mx-auto w-full max-w-md overflow-hidden bg-card")}>
        <div className="border-b border-border px-7 pt-7 pb-5 text-center">
          <p className="text-sm text-muted-foreground">{t("household")}</p>
          <p className="mt-2 font-heading text-3xl text-foreground">{t("cardTitle")}</p>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          {sent ? (
            <motion.div key="sent" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: EASE }} className="space-y-4 p-7 text-center" role="status">
              <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18 }} className="mx-auto grid size-14 place-items-center rounded-full bg-primary text-2xl text-primary-foreground">
                ✓
              </motion.div>
              <p className="text-sm leading-relaxed text-foreground">{t("sent")}</p>
              <p className="font-heading text-xl text-primary">{t("summary", { count, meal: t(`meals.${meal}`) })}</p>
              <button type="button" onClick={() => setSent(false)} className="tap text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
                {t("edit")}
              </button>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: EASE }}
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
              className="space-y-6 p-7"
            >
              <fieldset>
                <legend className="text-sm font-medium text-muted-foreground">{t("meal")}</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {MEALS.map((m) => (
                    <label
                      key={m}
                      className={cn(
                        "relative cursor-pointer rounded-full border px-4 py-2 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                        meal === m ? "border-primary text-primary-foreground" : "border-edge text-foreground",
                      )}
                    >
                      {meal === m && <motion.span layoutId="meal-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
                      <input type="radio" name="meal" value={m} checked={meal === m} onChange={() => setMeal(m)} className="sr-only" />
                      <span className="relative">{t(`meals.${m}`)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="flex items-center justify-between">
                <span id="party-label" className="text-sm font-medium text-muted-foreground">
                  {t("party")}
                </span>
                <div className="flex items-center gap-3" role="group" aria-labelledby="party-label">
                  <Stepper label={t("less")} disabled={count <= 1} onClick={() => setCount((n) => n - 1)}>
                    −
                  </Stepper>
                  <span className="w-6 overflow-hidden text-center font-heading text-2xl text-foreground" aria-live="polite">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span key={count} className="block" initial={{ y: "-100%" }} animate={{ y: "0%" }} exit={{ y: "100%" }} transition={{ duration: 0.3, ease: EASE }}>
                        {count}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                  <Stepper label={t("more")} disabled={count >= 6} onClick={() => setCount((n) => n + 1)}>
                    +
                  </Stepper>
                </div>
              </div>

              <label className="block">
                <span className="text-sm font-medium text-muted-foreground">{t("note")}</span>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  maxLength={280}
                  className="mt-2 w-full resize-none rounded-md border border-input bg-background p-3 text-base text-foreground outline-none focus:border-primary"
                />
              </label>

              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-muted-foreground">{t("music")}</span>
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    aria-pressed={playing}
                    className="tap rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
                  >
                    {playing ? t("pause") : t("play")}
                  </button>
                </div>
                <div className="mt-3 flex gap-2">
                  {TRACKS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={track === k}
                      onClick={() => setTrack(k)}
                      className={cn("tap rounded-full border px-3 py-1 text-xs", track === k ? "border-primary text-foreground" : "border-border text-muted-foreground")}
                    >
                      {t(`tracks.${k}`)}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex h-10 items-center gap-1" aria-hidden>
                  {WAVES[track].map((h, i) => (
                    <motion.span
                      key={i}
                      className="h-full flex-1 origin-center rounded-full bg-input"
                      animate={playing ? { scaleY: [h * 0.3, h, h * 0.5, h * 0.9, h * 0.3] } : { scaleY: 0.12 }}
                      transition={playing ? { duration: track === "traditional" ? 0.9 : 1.8, repeat: Infinity, ease: "easeInOut", delay: i * 0.06 } : { duration: 0.4 }}
                    />
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{t("musicNote")}</p>
              </div>

              <button type="submit" className="w-full rounded-full bg-primary py-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover">
                {t("send")}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </Reveal>
    </section>
  );
}

function Stepper({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full border border-edge text-lg text-foreground transition-colors hover:bg-primary-hover hover:text-primary-foreground disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-foreground"
    >
      {children}
    </button>
  );
}
