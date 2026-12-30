"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { LogoMark } from "@/components/logo";
import { cn } from "@/lib/utils";
import { EASE, MaskedLines, useSignedIn } from "./motion-kit";

// Pictures of three real templates (Betel Leaf Welcome, Gala Evening, Balloons & Bunting) with their sample details, in
// each language: public/home/card-<name>-<locale>.webp. Back to front; the front one is the page's largest picture.
const CARDS = [
  { name: "wedding", place: "left-0 top-[14%]", rotate: -8 },
  { name: "corporate", place: "right-0 top-[17%]", rotate: 8 },
  { name: "birthday", place: "left-[22.5%] top-0", rotate: 0 },
] as const;

export function Hero() {
  const t = useTranslations("marketing.hero");
  const nav = useTranslations("marketing.nav");
  const free = useTranslations("marketing.cta");
  const locale = useLocale();
  const signedIn = useSignedIn();
  return (
    <section aria-labelledby="hero-title" className="on-brand relative overflow-hidden bg-nelum text-rice">
      <LogoMark tone="dark" lighting="once" className="pointer-events-none absolute -right-28 -bottom-24 h-[21rem] w-[23rem] lg:-right-24 lg:-bottom-24 lg:h-[25rem] lg:w-[27.5rem] xl:-right-16 xl:-bottom-36 xl:h-[38rem] xl:w-[41.5rem]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pt-12 pb-16 md:px-8 lg:grid-cols-[1.15fr_1fr] lg:gap-8 lg:pt-20 lg:pb-28">
        <div>
          <h1 id="hero-title" className="font-heading text-display-lg">
            <MaskedLines lines={[t("line1"), t("line2")]} onLoad delay={0.05} />
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed lg:mt-7 lg:text-xl">{t("body")}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4 lg:mt-9">
            <Link href={signedIn ? "/dashboard" : "/register"} className="btn btn-inverse btn-xl px-7 text-lg font-bold">
              {signedIn ? nav("dashboard") : t("start")}
            </Link>
            <a href="#anatomy" className="inline-flex min-h-11 items-center font-medium underline decoration-petal/60 underline-offset-[6px] hover:decoration-rice">
              {t("explore")}
            </a>
          </div>
          {!signedIn && <p className="mt-6 text-sm">{free("free")}</p>}
        </div>

        <div role="img" aria-label={t("stackLabel")} className="relative mx-auto aspect-[10/9] w-full max-w-[33rem]">
          {CARDS.map(({ name, place, rotate }, i) => (
            // The cards fan out from a neat stack.
            <motion.div
              key={name}
              className={cn("absolute w-[55%] overflow-hidden rounded-xl shadow-float", place)}
              initial={{ rotate: 0, y: 28 }}
              animate={{ rotate, y: 0 }}
              transition={{ duration: 1.1, ease: EASE, delay: 0.15 + i * 0.08 }}
            >
              <Image src={`/home/card-${name}-${locale}.webp`} alt="" width={720} height={1008} sizes="(min-width: 1024px) 290px, 52vw" preload={name === "birthday"} className="h-auto w-full" />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
