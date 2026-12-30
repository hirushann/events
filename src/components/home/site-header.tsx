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
    <div role="radiogroup" aria-label={t("currency")} className={cn("flex rounded-full border border-edge p-0.5 text-xs font-semibold", className)}>
      {(["LKR", "USD"] as Currency[]).map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={currency === c}
          onClick={() => setCurrency(c)}
          className={cn("relative rounded-full px-3 py-1 transition-colors", currency === c ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
        >
          {currency === c && <motion.span layoutId={`currency-pill-${id}`} className="absolute inset-0 rounded-full bg-primary" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          <span className="relative">{c}</span>
        </button>
      ))}
    </div>
  );
}

export function SiteHeader({ brand }: { brand: string }) {
  const t = useTranslations("marketing.nav");
  const signedIn = useSignedIn();
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 min-[22.5rem]:px-5 sm:gap-6 md:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-heading text-lg min-[22.5rem]:text-xl sm:gap-2.5 sm:text-2xl whitespace-nowrap text-foreground">
          <LogoMark className="h-7 w-8 sm:h-8 sm:w-9" />
          <span>
            <BrandName name={brand} />
          </span>
        </Link>
        <nav aria-label={t("label")} className="ml-auto hidden items-center gap-7 text-sm text-muted-foreground lg:flex">
          <a href="#process" className="hover:text-foreground">
            {t("how")}
          </a>
          <a href="#hosting" className="hidden hover:text-foreground xl:inline">
            {t("features")}
          </a>
          <a href="#designs" className="hover:text-foreground">
            {t("suites")}
          </a>
          <a href="#pricing" className="hover:text-foreground">
            {t("price")}
          </a>
          <a href="#faq" className="hover:text-foreground">
            {t("faq")}
          </a>
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-3 lg:ml-0">
          <CurrencySwitch className="hidden sm:flex" />
          {!signedIn && (
            <Link href="/login" className="hidden text-sm text-foreground hover:underline sm:inline">
              {t("signIn")}
            </Link>
          )}
          <Link href={signedIn ? "/dashboard" : "/register"} className="btn btn-primary btn-lg h-auto min-h-9 min-w-0 shrink px-3 py-1 text-center text-sm leading-tight whitespace-normal min-[22.5rem]:px-4 sm:whitespace-nowrap max-sm:[&:lang(ta)]:px-2.5 max-sm:[&:lang(ta)]:text-xs">
            {signedIn ? t("dashboard") : t("start")}
          </Link>
        </div>
      </div>
    </header>
  );
}
