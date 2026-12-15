"use client";

import { BrandName, LogoMark } from "@/components/logo";
import { motion } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { useCurrency, useSignedIn, type Currency } from "./motion-kit";

export function CurrencySwitch({ className }: { className?: string }) {
  const t = useTranslations("marketing.nav");
  const { currency, setCurrency } = useCurrency();
  const id = useId(); // header and pricing each have a switch; each pill slides only within its own
  return (
    <div role="radiogroup" aria-label={t("currency")} className={cn("flex rounded-full border border-brass/40 p-0.5 font-atelier text-[0.68rem] font-semibold tracking-[0.14em]", className)}>
      {(["LKR", "USD"] as Currency[]).map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={currency === c}
          onClick={() => setCurrency(c)}
          className={cn("relative rounded-full px-3 py-1 transition-colors", currency === c ? "text-alabaster" : "text-stone hover:text-ink")}
        >
          {currency === c && <motion.span layoutId={`currency-pill-${id}`} className="absolute inset-0 rounded-full bg-ceylon" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          <span className="relative">{c}</span>
        </button>
      ))}
    </div>
  );
}

export function AtelierHeader({ brand }: { brand: string }) {
  const t = useTranslations("marketing.nav");
  const signedIn = useSignedIn();
  return (
    <header className="sticky top-0 z-50 border-b border-brass/25 bg-alabaster/70 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-3 sm:gap-6 md:px-8">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-medium sm:gap-2.5 sm:text-2xl tracking-wide whitespace-nowrap text-ink">
          <LogoMark className="size-6 sm:size-7" />
          <span>
            <BrandName name={brand} />
          </span>
        </Link>
        <nav aria-label={t("label")} className="ml-auto hidden items-center gap-7 font-atelier text-sm text-stone lg:flex">
          <a href="#process" className="hover:text-ink">
            {t("how")}
          </a>
          <a href="#suites" className="hover:text-ink">
            {t("suites")}
          </a>
          <a href="#pricing" className="hover:text-ink">
            {t("price")}
          </a>
          <a href="#faq" className="hover:text-ink">
            {t("faq")}
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-3 lg:ml-0">
          <CurrencySwitch className="hidden sm:flex" />
          {!signedIn && (
            <Link href="/login" className="hidden font-atelier text-sm text-ink hover:underline sm:inline">
              {t("signIn")}
            </Link>
          )}
          <Link href={signedIn ? "/dashboard" : "/register"} className="rounded-full bg-ink px-4 py-2 font-atelier text-sm font-medium whitespace-nowrap text-alabaster transition-colors hover:bg-ceylon">
            {signedIn ? t("dashboard") : t("start")}
          </Link>
        </div>
      </div>
    </header>
  );
}
