"use client";

import { MotionConfig, motion, type HTMLMotionProps } from "motion/react";
import { createContext, useContext, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Shared pieces for the home page: easing, reveals, the card style, and the LKR/USD choice.

export const EASE = [0.22, 1, 0.36, 1] as const;
const VIEWPORT = { once: true, amount: 0.25 } as const;

export type Currency = "LKR" | "USD";
const CurrencyContext = createContext<{ currency: Currency; setCurrency: (c: Currency) => void }>({ currency: "LKR", setCurrency: () => {} });
export const useCurrency = () => useContext(CurrencyContext);
const SignedInContext = createContext(false);
/** True for a visitor with a session: calls to action lead to the dashboard, not sign-up. */
export const useSignedIn = () => useContext(SignedInContext);

/** Wraps the whole page: honours the visitor's reduced-motion setting and holds the currency. */
export function HomeRoot({ children, signedIn = false }: { children: ReactNode; signedIn?: boolean }) {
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
  // The padding keeps the tails of g, y and Tamil letters inside the mask; the margin takes that room back.
  // The mask (not the clipped line inside it) is what scrolls into view, so it carries the trigger.
  return (
    <>
      {lines.map((line, i) => (
        <motion.span
          key={i}
          className="-mb-[0.18em] block overflow-hidden pb-[0.26em]"
          initial="hidden"
          {...(onLoad ? { animate: "shown" } : { whileInView: "shown", viewport: VIEWPORT })}
        >
          <motion.span
            className={cn("block", className)}
            variants={{ hidden: { y: "130%" }, shown: { y: "0%" } }}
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

/** The page's cards: white, softly rounded, a hairline and a light plum shadow. */
export const PANEL = "rounded-[1.25rem] border border-border bg-card shadow-soft";
