import type { ReactNode } from "react";
import { LogoMark } from "@/components/logo";

/** A branded full-page message for guest URLs with no invitation to show (unknown link, unpublished draft). */
export function Notice({ lang, title, children }: { lang?: string; title: ReactNode; children: ReactNode }) {
  return (
    <main lang={lang} className="grid min-h-dvh place-items-center bg-alabaster p-6 text-ink">
      <div className="grid w-full max-w-md justify-items-center gap-4 rounded-2xl border border-brass/30 bg-white px-6 py-10 text-center shadow-[0_1px_3px_rgba(23,21,19,0.05)]">
        <LogoMark className="size-12" />
        <h1 className="font-heading text-3xl leading-tight font-medium">{title}</h1>
        <span aria-hidden className="h-px w-12 bg-brass/60" />
        {children}
      </div>
    </main>
  );
}

/** Shown at once while a draft or password-protected page is checked, instead of a blank screen. Says nothing about the event. */
export function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="grid min-h-dvh place-items-center bg-alabaster">
      <LogoMark className="size-12 animate-pulse" />
    </div>
  );
}
