"use client";

import { Popover } from "@base-ui/react/popover";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ComponentProps } from "react";
import { Select } from "@/components/form";
import { Tip } from "@/components/tooltip";
import { clockTime, longDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${String(y).padStart(4, "0")}-${pad(m + 1)}-${pad(d)}`;
/** Today as YYYY-MM-DD on this device. */
export const today = () => {
  const now = new Date();
  return ymd(now.getFullYear(), now.getMonth(), now.getDate());
};

export type DateTimeLabels = { placeholder: string; prevMonth: string; nextMonth: string; hour: string; minute: string; period: string; clear: string; done: string; past: string };

/** The picker's labels from `functions.picker` (both forms that use it already receive the functions namespace). */
export function usePickerLabels(): DateTimeLabels {
  const t = useTranslations("functions.picker");
  return { placeholder: t("placeholder"), prevMonth: t("prevMonth"), nextMonth: t("nextMonth"), hour: t("hour"), minute: t("minute"), period: t("period"), clear: t("clear"), done: t("done"), past: t("past") };
}

const select = "w-auto gap-1 px-2";

/**
 * Date and time in one control, as the wall-clock string the forms send ("YYYY-MM-DDTHH:mm", "" when empty).
 * A calendar and three selects in place of the browser's datetime-local field, which accepts six-digit years and
 * looks different on every phone. Days before `min` (YYYY-MM-DD) cannot be picked; a value already in the past
 * (an old event being edited) is kept and flagged.
 */
export function DateTimePicker({
  value,
  onChange,
  min,
  optional,
  dateOnly,
  labels,
  className,
  ...trigger
}: {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  /** Shows a Clear button. */
  optional?: boolean;
  /** A day without a time: the value is "YYYY-MM-DD". */
  dateOnly?: boolean;
  labels: DateTimeLabels;
} & Omit<ComponentProps<"button">, "value" | "onChange">) {
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value);
  const date = match ? { y: +match[1], m: +match[2] - 1, d: +match[3] } : null;
  const time = match?.[4] ? { h: +match[4], min: +match[5] } : { h: 10, min: 0 };
  const now = new Date();
  // The month on show: follows the value until the host pages away from it.
  const [paged, setPaged] = useState<{ y: number; m: number } | null>(null);
  const view = paged ?? (date ? { y: date.y, m: date.m } : { y: now.getFullYear(), m: now.getMonth() });

  const set = (d: { y: number; m: number; d: number }, t = time) => onChange(dateOnly ? ymd(d.y, d.m, d.d) : `${ymd(d.y, d.m, d.d)}T${pad(t.h)}:${pad(t.min)}`);
  const setTime = (t: { h: number; min: number }) => date && set(date, t);
  const page = (by: number) => {
    const next = new Date(view.y, view.m + by, 1);
    if (next.getFullYear() >= 1 && next.getFullYear() <= 9999) setPaged({ y: next.getFullYear(), m: next.getMonth() });
  };

  // Local Dates carry the wall-clock parts only for formatting; no time zone maths happens here.
  // Sinhala goes through the app's own wording: this text is rendered on the server too, and many browsers lack Sinhala data.
  const wall = date && new Date(Date.UTC(date.y, date.m, date.d, time.h, time.min));
  const shown =
    wall &&
    (locale.startsWith("si")
      ? [longDate(wall, "UTC", locale, false), !dateOnly && clockTime(wall, "UTC", locale)].filter(Boolean).join(", ")
      : // Date and time are formatted apart: asked for both at once, Safari writes "Mar 12, 2027 at 9:41 AM" where the
        // server writes "Mar 12, 2027, 9:41 AM", and the page fails to hydrate.
        [new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(wall), !dateOnly && clockTime(wall, "UTC", locale)].filter(Boolean).join(", "));
  const monthTitle = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(view.y, view.m, 1));
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  const fullDay = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const lead = new Date(view.y, view.m, 1).getDay(); // Sunday first
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const isPast = !!date && ymd(date.y, date.m, date.d) < today();
  const hour12 = time.h % 12 || 12;
  const pm = time.h >= 12;

  return (
    <div className="grid gap-1.5">
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setPaged(null);
        }}
      >
        <Popover.Trigger
          {...trigger}
          className={cn(
            "flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-transparent px-2.5 text-left text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-base",
            !shown && "text-muted-foreground",
            className,
          )}
        >
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{shown ?? labels.placeholder}</span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner sideOffset={6} align="start" className="z-[90]">
            <Popover.Popup className="popup grid w-[19rem] max-w-[calc(100vw-1.5rem)] gap-3 p-3">
              <div className="flex items-center justify-between gap-2">
                <Tip label={labels.prevMonth}>
                  <button type="button" aria-label={labels.prevMonth} onClick={() => page(-1)} className="grid size-9 place-items-center rounded-lg hover:bg-muted">
                    <ChevronLeft className="size-4" aria-hidden />
                  </button>
                </Tip>
                <p aria-live="polite" className="text-base font-semibold">
                  {monthTitle}
                </p>
                <Tip label={labels.nextMonth}>
                  <button type="button" aria-label={labels.nextMonth} onClick={() => page(1)} className="grid size-9 place-items-center rounded-lg hover:bg-muted">
                    <ChevronRight className="size-4" aria-hidden />
                  </button>
                </Tip>
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center">
                {Array.from({ length: 7 }, (_, i) => (
                  <span key={i} aria-hidden className="py-1 text-sm text-muted-foreground">
                    {weekday.format(new Date(2023, 0, 1 + i)) /* 1 Jan 2023 was a Sunday */}
                  </span>
                ))}
                {Array.from({ length: lead }, (_, i) => (
                  <span key={`lead-${i}`} />
                ))}
                {Array.from({ length: days }, (_, i) => {
                  const d = i + 1;
                  const key = ymd(view.y, view.m, d);
                  const chosen = !!date && key === ymd(date.y, date.m, date.d);
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!!min && key < min}
                      aria-pressed={chosen}
                      aria-label={fullDay.format(new Date(view.y, view.m, d))}
                      onClick={() => set({ y: view.y, m: view.m, d })}
                      className={cn(
                        "grid h-9 place-items-center rounded-lg text-base lining-nums outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:text-muted-foreground/40",
                        key === today() && "font-semibold text-primary ring-1 ring-nelum/40",
                        chosen && "bg-primary font-semibold text-primary-foreground ring-0 hover:bg-primary",
                      )}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5 border-t pt-3">
                {!dateOnly && (
                  <>
                    <Select aria-label={labels.hour} disabled={!date} className={select} value={hour12} onChange={(e) => setTime({ h: (+e.target.value % 12) + (pm ? 12 : 0), min: time.min })}>
                      {Array.from({ length: 12 }, (_, i) => (
                        <option key={i} value={i + 1}>
                          {i + 1}
                        </option>
                      ))}
                    </Select>
                    <span aria-hidden>:</span>
                    <Select aria-label={labels.minute} disabled={!date} className={select} value={time.min} onChange={(e) => setTime({ h: time.h, min: +e.target.value })}>
                      {Array.from({ length: 60 }, (_, i) => (
                        <option key={i} value={i}>
                          {pad(i)}
                        </option>
                      ))}
                    </Select>
                    <Select aria-label={labels.period} disabled={!date} className={select} value={pm ? "pm" : "am"} onChange={(e) => setTime({ h: (time.h % 12) + (e.target.value === "pm" ? 12 : 0), min: time.min })}>
                      <option value="am">AM</option>
                      <option value="pm">PM</option>
                    </Select>
                  </>
                )}
                <span className="flex-1" />
                {optional && value && (
                  <button type="button" onClick={() => onChange("")} className="rounded-lg px-2 py-2 text-base text-muted-foreground hover:bg-muted">
                    {labels.clear}
                  </button>
                )}
                <button type="button" onClick={() => setOpen(false)} className="rounded-lg bg-primary px-3 py-2 text-base font-medium text-primary-foreground">
                  {labels.done}
                </button>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      {isPast && (
        <p role="status" className="text-sm font-medium text-warning">
          {labels.past}
        </p>
      )}
    </div>
  );
}
