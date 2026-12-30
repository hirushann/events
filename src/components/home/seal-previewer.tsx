"use client";

import { AnimatePresence, motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DateTimePicker } from "@/components/date-time-picker";
import { DesignThumb } from "@/components/design-thumb";
import { clockTime, longDate } from "@/lib/datetime";
import { INTL_LOCALE } from "@/lib/design/data";
import type { Design } from "@/lib/design/schema";
import { InviteFace, WaxSeal, initials } from "./invite-card";
import { EASE, MaskedLines, PANEL, Reveal } from "./motion-kit";
import { OCCASIONS, SAMPLE_KEYS, SAMPLE_WHEN, type SampleKey } from "./occasions";

const FIELD = "w-full rounded-none border-0 border-b border-input bg-transparent px-0 py-2 text-foreground outline-none focus:border-primary";
const LABEL = "text-sm font-medium text-muted-foreground";
const chip = (on: boolean) =>
  cn(
    "cursor-pointer rounded-full border px-2 py-2 text-center text-xs transition-colors sm:px-4 sm:text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
    on ? "border-primary bg-primary text-primary-foreground" : "border-edge text-foreground hover:border-foreground",
  );

// Inputs are plain strings ("2027-03-12", "09:41"); formatting them in UTC keeps server and browser output identical.
// Same formats as the app's cards and guest pages (longDate, clockTime).
const intl = (locale: string) => INTL_LOCALE[locale as keyof typeof INTL_LOCALE] ?? "en-GB";
function formatDate(value: string, locale: string) {
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return value;
  return longDate(new Date(Date.UTC(y, m - 1, d)), "UTC", intl(locale));
}
function formatTime(value: string, locale: string) {
  const [h, min] = value.split(":").map(Number);
  if (h === undefined || min === undefined || Number.isNaN(h) || Number.isNaN(min)) return value;
  return clockTime(new Date(Date.UTC(2000, 0, 1, h, min)), "UTC", intl(locale));
}

/** Initials for the seal from one name: "Ananda Perera" → "AP", "Senuli" → "S". */
const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

/** A real template the visitor can try: the same design the gallery and the app use, with the event types it suits. */
export type DemoTemplate = { key: string; name: string; types: string[]; design: Design };

export function SealPreviewer({ templates }: { templates: DemoTemplate[] }) {
  const t = useTranslations("marketing.seal");
  const c = useTranslations("marketing.card");
  const sample = useTranslations("marketing.samples");
  const occasionName = useTranslations("marketing.occasions.items");
  const locale = useLocale();
  const p = useTranslations("marketing.seal.picker");
  const pickerLabels = { placeholder: p("placeholder"), prevMonth: p("prevMonth"), nextMonth: p("nextMonth"), hour: p("hour"), minute: p("minute"), period: p("period"), clear: p("clear"), done: p("done"), past: p("past") };
  // The occasion picks the fields, the date and the templates on offer: those made for its event type.
  const [occasion, setOccasion] = useState<SampleKey>("wedding");
  const couple = occasion === "wedding";
  const [a, setA] = useState(t("aDefault"));
  const [b, setB] = useState(t("bDefault"));
  const [date, setDate] = useState(SAMPLE_WHEN.wedding.slice(0, 10));
  const [time, setTime] = useState(SAMPLE_WHEN.wedding.slice(11));
  const [venue, setVenue] = useState(t("venueDefault"));
  const pickOccasion = (key: SampleKey) => {
    setOccasion(key);
    setA(key === "wedding" ? t("aDefault") : sample(`${key}.names`));
    setVenue(key === "wedding" ? t("venueDefault") : sample(`${key}.venue`));
    setDate(SAMPLE_WHEN[key].slice(0, 10));
    setTime(SAMPLE_WHEN[key].slice(11));
  };
  const type = OCCASIONS.find((o) => o.key === occasion)!.type;
  const offered = templates.filter((x) => x.types.includes(type));
  const [picked, setPicked] = useState<string>();
  const template = offered.find((x) => x.key === picked) ?? offered[0];
  const [open, setOpen] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);

  const names = couple ? `${a.trim() || "…"} & ${b.trim() || "…"}` : a.trim() || "…";
  const clock = formatTime(time, locale);
  const face = {
    together: couple ? c("together") : sample(`${occasion}.together`),
    names,
    request: couple ? c("request") : sample(`${occasion}.request`),
    date: formatDate(date, locale),
    pill: couple ? c("nekath", { time: clock }) : t(`pills.${occasion}`, { time: clock }),
    venue,
  };
  // The chosen template, filled with what was typed; without one (an unseeded database) a drawn sample card.
  const data = { hostNames: names, eventTitle: names, date: face.date, time: clock, nekath: clock, venue, address: "" };
  const card = (width?: number) => (template ? <DesignThumb design={template.design} data={data} width={width} /> : <InviteFace {...face} />);
  const ratio = template ? template.design.width / template.design.height : 4 / 5;
  const waTitle = couple ? t("waTitle", { a: a.trim() || "…", b: b.trim() || "…" }) : t(`waTitles.${occasion}`, { a: a.trim() || "…" });

  return (
    <section aria-labelledby="seal-title" className="mx-auto max-w-7xl px-5 py-28 [contain-intrinsic-size:auto_1100px] [content-visibility:auto] md:px-8 lg:py-36">
      <div className="max-w-2xl">
        <h2 id="seal-title" className="font-heading text-display text-foreground">
          <MaskedLines lines={[t("title")]} />
        </h2>
        <Reveal delay={0.1}>
          <p className="mt-6 text-lg leading-relaxed text-muted-foreground">{t("body")}</p>
        </Reveal>
      </div>

      <div className="mt-16 grid grid-cols-[minmax(0,1fr)] items-start gap-14 lg:grid-cols-[0.9fr_1.1fr]">
        {/* GET /start carries the names through sign-up into the create-event wizard. */}
        <form action="/start" method="get" className={cn(PANEL, "space-y-6 p-7 md:p-9")}>
          {/* The new event starts as this type in the create-event wizard. */}
          <input type="hidden" name="type" value={type} />
          <fieldset>
            <legend className={LABEL}>{t("occasion")}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {SAMPLE_KEYS.map((key) => (
                <label key={key} className={chip(occasion === key)}>
                  <input type="radio" checked={occasion === key} onChange={() => pickOccasion(key)} className="sr-only" />
                  {occasionName(`${key}.name`)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-6 sm:grid-cols-2">
            <label className={cn("block space-y-1", !couple && "sm:col-span-2")}>
              <span className={LABEL}>{couple ? t("a") : t(`names.${occasion}`)}</span>
              <input name="a" value={a} onChange={(e) => setA(e.target.value)} maxLength={90} autoComplete="off" className={FIELD} />
            </label>
            {couple && (
              <label className="block space-y-1">
                <span className={LABEL}>{t("b")}</span>
                <input name="b" value={b} onChange={(e) => setB(e.target.value)} maxLength={90} autoComplete="off" className={FIELD} />
              </label>
            )}
            <div className="space-y-1 sm:col-span-2">
              <span id="seal-when" className={LABEL}>{couple ? t("when") : t("whenPlain")}</span>
              <DateTimePicker
                aria-labelledby="seal-when"
                labels={pickerLabels}
                value={`${date}T${time}`}
                onChange={(v) => {
                  if (!v) return;
                  setDate(v.slice(0, 10));
                  setTime(v.slice(11));
                }}
                className="rounded-none border-0 border-b border-input px-0 text-foreground focus-visible:border-primary focus-visible:ring-0"
              />
            </div>
          </div>
          <label className="block space-y-1">
            <span className={LABEL}>{t("venue")}</span>
            <input value={venue} onChange={(e) => setVenue(e.target.value)} maxLength={90} autoComplete="off" className={FIELD} />
          </label>
          {offered.length > 0 && (
            <fieldset>
              <legend className={LABEL}>{t("style")}</legend>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {offered.map((x) => (
                  <label key={x.key} className={chip(template?.key === x.key)}>
                    {/* Sent to /start as the template the new event begins with. */}
                    <input type="radio" name="tpl" value={x.key} checked={template?.key === x.key} onChange={() => setPicked(x.key)} className="sr-only" />
                    {x.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-pressed={open}
              className="btn btn-secondary btn-xl"
            >
              {open ? t("reseal") : t("preview")}
            </button>
            <button type="submit" className="btn btn-primary btn-xl">
              {t("make")}
            </button>
          </div>
          <p className="text-xs text-muted-foreground">{t("note")}</p>
        </form>

        <div className="space-y-8">
          <Envelope open={open} card={card()} ratio={ratio} letters={couple ? initials(a, b) : initialsOf(a)} label={t("envelopeLabel")} />
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={whatsapp}
              onClick={() => setWhatsapp((w) => !w)}
              className={cn("relative h-6 w-11 rounded-full transition-colors", whatsapp ? "bg-success" : "bg-input")}
            >
              <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 32 }} className={cn("absolute top-1 size-4 rounded-full bg-white shadow", whatsapp ? "right-1" : "left-1")} />
              <span className="sr-only">{t("whatsapp")}</span>
            </button>
            <span aria-hidden className="text-sm text-foreground">
              {t("whatsapp")}
            </span>
          </div>
          <AnimatePresence>
            {whatsapp && (
              <motion.div
                key="wa"
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12 }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                <WhatsAppPreview face={face} thumb={card(64)} title={waTitle} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

type Face = Parameters<typeof InviteFace>[0];

function Envelope({ open, card, ratio, letters, label }: { open: boolean; card: ReactNode; ratio: number; letters: string; label: string }) {
  return (
    <div role="img" aria-label={label} className="relative mx-auto mt-40 aspect-[3/2] w-full max-w-md [perspective:1200px]">
      {/* Back of the envelope. */}
      <div className="absolute inset-0 rounded-sm bg-[#d9ccb4] shadow-float" />
      {/* The card: slides up out of the pocket once the flap is open. */}
      {/* The card is taller than the envelope: clip it at the envelope's bottom edge only. */}
      <div className="absolute inset-0 z-[2] [clip-path:inset(-300%_-10%_0_-10%)]">
        <motion.div
          className="absolute inset-x-[6%] top-[6%] overflow-hidden rounded-sm border border-border bg-white text-[clamp(9px,2.6vw,13px)] shadow-raised"
          style={{ aspectRatio: ratio }}
          initial={false}
          // The same rise whatever the card's shape (a taller card moves a smaller share of its height).
          animate={{ y: open ? `${-57.6 * ratio}%` : "0%" }}
          transition={{ duration: 0.9, ease: EASE, delay: open ? 0.75 : 0 }}
        >
          {card}
        </motion.div>
      </div>
      {/* Front pocket. */}
      <div className="absolute inset-0 z-[3] rounded-sm bg-[#e8dcc6] [clip-path:polygon(0_0,50%_52%,100%_0,100%_100%,0_100%)]" />
      {/* Flap: folds back behind the card after the seal breaks. */}
      <motion.div
        className="absolute inset-x-0 top-0 h-[58%] origin-top bg-[#dfd1b8] [clip-path:polygon(0_0,100%_0,50%_100%)]"
        initial={false}
        animate={{ rotateX: open ? 180 : 0, zIndex: open ? 1 : 4 }}
        transition={{ rotateX: { duration: 0.7, ease: EASE, delay: open ? 0.3 : 0.6 }, zIndex: { delay: 0.6 } }}
      />
      {/* Seal: two halves that crack apart. */}
      <div className="absolute top-[58%] left-1/2 z-[5] size-16 -translate-x-1/2 -translate-y-1/2">
        {[0, 1].map((half) => (
          <motion.div
            key={half}
            className="absolute inset-0"
            // Outer points sit beyond the box so the seal's shadow isn't cut square.
            style={{ clipPath: half ? "polygon(52% -40%,140% -40%,140% 140%,46% 140%,56% 55%,44% 40%)" : "polygon(-40% -40%,52% -40%,44% 40%,56% 55%,46% 140%,-40% 140%)" }}
            initial={false}
            animate={open ? { x: half ? 26 : -26, y: 30, rotate: half ? 24 : -24, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
            transition={{ duration: 0.55, ease: EASE, delay: open ? 0 : 1 }}
          >
            <WaxSeal letters={letters} className="size-16 text-base" />
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function WhatsAppPreview({ face, thumb, title }: { face: Face; thumb: ReactNode; title: string }) {
  const t = useTranslations("marketing.seal");
  return (
    <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-plum/10 shadow-float">
      <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
        <span className="grid size-9 place-items-center rounded-full bg-white/20 text-sm font-semibold">{t("waGroup")[0]}</span>
        <p className="text-sm font-semibold">{t("waGroup")}</p>
      </div>
      <div className="bg-[#efeae2] p-4">
        <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-none bg-[#d9fdd3] p-1.5 shadow-sm">
          <div className="flex gap-3 rounded-md bg-[#cfeec8] p-2">
            <div className="h-20 w-16 shrink-0 overflow-hidden rounded-sm text-[5px]">
              {thumb}
            </div>
            <div className="min-w-0 py-1">
              <p className="truncate text-sm font-semibold text-[#111b21]">{title}</p>
              <p className="line-clamp-2 text-xs text-[#54656f]">
                {face.date} · {face.venue}
              </p>
              <p className="mt-1 text-xs text-[#54656f]">{t("waSite")}</p>
            </div>
          </div>
          <p className="px-1.5 pt-1.5 text-sm text-[#111b21]">{t("waMessage")}</p>
          <p className="px-1.5 text-right text-xs text-[#667781]">9:41 ✓✓</p>
        </div>
      </div>
    </div>
  );
}
