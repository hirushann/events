"use client";

import { useActionState, useEffect, useSyncExternalStore } from "react";
import type { Result } from "@/lib/result";

// Small client pieces of the guest page. Labels arrive as props (translated on the server), so the guest
// page ships no message bundle.

const subscribeMinute = (cb: () => void) => {
  const id = setInterval(cb, 30_000);
  return () => clearInterval(id);
};
// Rounded so the snapshot is stable between ticks.
const nowMinute = () => Math.floor(Date.now() / 60_000) * 60_000;

/** "in 3 days" / "in 5 hours", in the guest's language via Intl. Client-only, so no hydration mismatch. */
export function Countdown({ at, locale }: { at: string; locale: string }) {
  const now = useSyncExternalStore(subscribeMinute, nowMinute, () => null);
  if (now === null) return null;
  const minutes = Math.round((Date.parse(at) - now) / 60_000);
  if (minutes <= 0) return null;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const text =
    minutes >= 2 * 24 * 60 ? rtf.format(Math.round(minutes / (24 * 60)), "day")
    : minutes >= 120 ? rtf.format(Math.round(minutes / 60), "hour")
    : rtf.format(minutes, "minute");
  return <span className="rounded-full bg-ceylon/10 px-2.5 py-0.5 text-xs font-medium text-ceylon">{text}</span>;
}

const noSubscribe = () => () => {};

/**
 * " · Sri Lanka time" after a start time, only for a guest whose own clock differs from the event's at that
 * moment (an aunt in Melbourne); guests in the same zone just see the time. Client-only: the server can't know.
 */
export function ZoneNote({ at, offset, label }: { at: number; offset: number; label: string }) {
  const differs = useSyncExternalStore(noSubscribe, () => new Date(at).getTimezoneOffset() !== -offset, () => false);
  return differs ? <> · {label}</> : null;
}

/**
 * Days, hours and minutes to the first function, as three numerals. Client-only (the server's "now" would be
 * cached with the page); shows nothing once the function has started.
 */
export function BigCountdown({ at, labels }: { at: number; labels: { title: string; days: string; hours: string; minutes: string } }) {
  const now = useSyncExternalStore(subscribeMinute, nowMinute, () => null);
  if (now === null || at <= now) return null;
  const total = Math.floor((at - now) / 60_000);
  const parts: [number, string][] = [
    [Math.floor(total / 1440), labels.days],
    [Math.floor((total % 1440) / 60), labels.hours],
    [total % 60, labels.minutes],
  ];
  return (
    <div role="timer" aria-label={`${labels.title}: ${parts.map(([n, l]) => `${n} ${l}`).join(", ")}`} className="mt-3 grid justify-items-center gap-2">
      <p aria-hidden className="text-sm text-stone">{labels.title}</p>
      <div aria-hidden className="flex gap-2">
        {parts.map(([n, label]) => (
          <div key={label} className="grid min-w-[4.75rem] justify-items-center rounded-xl border border-brass/40 bg-white px-3 py-2">
            <span className="font-heading text-4xl leading-none font-semibold text-ceylon tabular-nums lining-nums">{n}</span>
            <span className="mt-1 text-xs text-stone">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Draft preview: the tab shows the event's name (the page's own title is the "not ready yet" one guests get). */
export function TabTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}

/** Tells the server this personal link was opened in a real browser. Renders nothing. */
export function MarkOpened({ action }: { action: () => Promise<unknown> }) {
  useEffect(() => {
    void action().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per page load
  }, []);
  return null;
}

/** Language links that keep ?t= (the personal token) when switching. */
export function LanguageLinks({ links, current, label }: { links: { locale: string; href: string; name: string }[]; current: string; label: string }) {
  return (
    <nav aria-label={label} className="flex gap-1 text-sm">
      {links.map((l) => (
        <a
          key={l.locale}
          href={l.href}
          lang={l.locale}
          // System font: a webfont here would download all of Noto Sinhala/Tamil just for this label.
          style={{ fontFamily: "system-ui, sans-serif" }}
          aria-current={l.locale === current ? "page" : undefined}
          onClick={(e) => {
            // The server already puts the personal token in the href; this only covers the static fallback.
            if (l.href.includes("?")) return;
            e.preventDefault();
            window.location.href = l.href + window.location.search;
          }}
          className={`inline-flex min-h-11 items-center rounded-full px-4 ${l.locale === current ? "bg-ceylon text-white" : "hover:bg-black/5"}`}
        >
          {l.name}
        </a>
      ))}
    </nav>
  );
}

export function PasswordForm({
  action,
  labels,
}: {
  action: (prev: Result | null, formData: FormData) => Promise<Result>;
  labels: { title: string; label: string; submit: string; wrong: string };
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const wrong = state && !state.ok;
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm place-content-center gap-4 p-6">
      <h1 className="text-center text-xl font-semibold">{labels.title}</h1>
      <form action={formAction} className="grid gap-3">
        <label htmlFor="pw" className="text-sm font-medium">
          {labels.label}
        </label>
        <input
          id="pw"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          aria-invalid={wrong || undefined}
          aria-describedby={wrong ? "pw-error" : undefined}
          className="h-11 rounded-lg border border-black/20 bg-white px-3 text-base"
        />
        {wrong && (
          <p id="pw-error" role="alert" className="text-sm text-red-700">
            {labels.wrong}
          </p>
        )}
        <button type="submit" disabled={pending} className="h-11 rounded-full bg-ceylon font-medium text-white disabled:opacity-60">
          {labels.submit}
        </button>
      </form>
    </main>
  );
}
