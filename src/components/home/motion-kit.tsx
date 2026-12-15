"use client";

import { MotionConfig, motion, type HTMLMotionProps } from "motion/react";
import { createContext, useContext, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Shared pieces for the home page: easing, reveals, the paper grain, and the LKR/USD choice.

export const EASE = [0.22, 1, 0.36, 1] as const;
const VIEWPORT = { once: true, amount: 0.25 } as const;

export type Currency = "LKR" | "USD";
const CurrencyContext = createContext<{ currency: Currency; setCurrency: (c: Currency) => void }>({ currency: "LKR", setCurrency: () => {} });
export const useCurrency = () => useContext(CurrencyContext);
const SignedInContext = createContext(false);
/** True for a visitor with a session: calls to action lead to the dashboard, not sign-up. */
export const useSignedIn = () => useContext(SignedInContext);

/** Wraps the whole page: honours the visitor's reduced-motion setting and holds the currency. */
export function AtelierRoot({ children, signedIn = false }: { children: ReactNode; signedIn?: boolean }) {
  const [currency, setCurrency] = useState<Currency>("LKR");
  return (
    <MotionConfig reducedMotion="user">
      <SignedInContext.Provider value={signedIn}>
        <CurrencyContext.Provider value={{ currency, setCurrency }}>{children}</CurrencyContext.Provider>
      </SignedInContext.Provider>
    </MotionConfig>
  );
}

/** Headline whose lines rise out of a mask, one after another. `onLoad` plays at once instead of on scroll. */
export function MaskedLines({ lines, className, onLoad, delay = 0 }: { lines: string[]; className?: string; onLoad?: boolean; delay?: number }) {
  // The mask (not the clipped line inside it) is what scrolls into view, so it carries the trigger.
  return (
    <>
      {lines.map((line, i) => (
        <motion.span
          key={i}
          className="block overflow-hidden pb-[0.08em]"
          initial="hidden"
          {...(onLoad ? { animate: "shown" } : { whileInView: "shown", viewport: VIEWPORT })}
        >
          <motion.span
            className={cn("block", className)}
            variants={{ hidden: { y: "100%" }, shown: { y: "0%" } }}
            transition={{ duration: 1.1, ease: EASE, delay: delay + i * 0.12 }}
          >
            {line}
          </motion.span>
        </motion.span>
      ))}
    </>
  );
}

/** Fades and lifts its content in once it scrolls into view. */
export function Reveal({ delay = 0, className, ...rest }: HTMLMotionProps<"div"> & { delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.9, ease: EASE, delay }}
      {...rest}
    />
  );
}

/** Small caps label above a headline. `onDark`: over the pond or deep green, where the lighter gold is the readable one. */
export function Eyebrow({ children, className, onDark }: { children: ReactNode; className?: string; onDark?: boolean }) {
  return <p className={cn("font-atelier text-xs font-medium tracking-[0.28em] uppercase", onDark ? "text-brass" : "text-brass-deep", className)}>{children}</p>;
}

// Fractal noise as a data URI: the cotton-rag texture laid over the whole page.
const NOISE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

export function Grain() {
  return <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] opacity-[0.03]" style={{ backgroundImage: NOISE }} />;
}

/** The heavy-stationery look: paper fill, brass hairline, layered soft shadow. */
export const PAPER =
  "bg-paper border border-brass/40 shadow-paper";
