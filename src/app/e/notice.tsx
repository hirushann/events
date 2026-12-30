import type { ReactNode } from "react";
import { LogoMark } from "@/components/logo";

/** A branded full-page message for guest URLs with no invitation to show (unknown link, unpublished draft). */
export function Notice({ lang, title, children }: { lang?: string; title: ReactNode; children: ReactNode }) {
  return (
    <main lang={lang} className="grid min-h-dvh place-items-center bg-background p-6 text-foreground">
      <div className="grid w-full max-w-md justify-items-center gap-4 rounded-2xl border border-border bg-white px-6 py-10 text-center shadow-card">
        <LogoMark className="h-14 w-16" />
        <h1 className="font-heading text-3xl leading-tight">{title}</h1>
        {children}
      </div>
    </main>
  );
}

/** Shown at once while a draft or password-protected page is checked, instead of a blank screen. Says nothing about the event. */
export function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="grid min-h-dvh place-items-center bg-background">
      <LogoMark className="h-14 w-16" lighting="loading" />
    </div>
  );
}
