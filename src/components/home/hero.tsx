"use client";

import { motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { InviteFace, Lotus, WaxSeal } from "./invite-card";
import { EASE, Eyebrow, MaskedLines, PAPER, useSignedIn } from "./motion-kit";
import { PondCanvas } from "./pond-canvas";

const SPRING = { stiffness: 150, damping: 18, mass: 0.6 };

export function Hero() {
  const t = useTranslations("marketing.hero");
  const nav = useTranslations("marketing.nav");
  const signedIn = useSignedIn();
  const c = useTranslations("marketing.card");
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });

  // The stack fans apart as the page scrolls; badges move fastest. The pond behind moves its own camera.
  const backY = useTransform(scrollYProgress, [0, 1], [0, -90]);
  const backR = useTransform(scrollYProgress, [0, 1], [-5, -14]);
  const midY = useTransform(scrollYProgress, [0, 1], [0, -40]);
  const midR = useTransform(scrollYProgress, [0, 1], [3, 11]);
  const frontY = useTransform(scrollYProgress, [0, 1], [0, 50]);
  const badge1 = useTransform(scrollYProgress, [0, 1], [0, -160]);
  const badge2 = useTransform(scrollYProgress, [0, 1], [0, -240]);
  const badge3 = useTransform(scrollYProgress, [0, 1], [0, -110]);

  // Pointer tilt, sprung so it settles like card stock rather than snapping.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-12, 12]), SPRING);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [10, -10]), SPRING);
  const [hover, setHover] = useState(false);

  return (
    // Night water under the card: the gradient is what shows before the scene draws, or without WebGL.
    <section ref={ref} aria-labelledby="hero-title" className="relative overflow-hidden bg-[linear-gradient(180deg,#030d0a,#123a2f_32%,#04130f)] text-alabaster">
      <PondCanvas className="absolute inset-0 size-full" />
      {/* Keeps the headline readable over the water. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(3,13,10,0.7),rgba(3,13,10,0.25)_55%,transparent)] lg:bg-[linear-gradient(90deg,rgba(3,13,10,0.78),rgba(3,13,10,0.4)_42%,transparent_68%)]" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pt-16 pb-24 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-24 lg:pb-36">
        <div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, ease: EASE }}>
            <Eyebrow>{t("eyebrow")}</Eyebrow>
          </motion.div>
          <h1 id="hero-title" className="mt-6 font-display text-[clamp(3rem,6vw,5.6rem)] leading-[0.95] font-medium tracking-[-0.01em] text-alabaster">
            <MaskedLines lines={[t("line1"), t("line2")]} onLoad delay={0.1} />
            <MaskedLines lines={[t("line3")]} onLoad delay={0.34} className="text-[#e3c583] italic" />
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.6 }}
            className="mt-8 max-w-xl font-atelier text-lg leading-relaxed text-alabaster/80"
          >
            {t("body")}
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.75 }}
            className="mt-10 flex flex-wrap items-center gap-4"
          >
            <Link href={signedIn ? "/dashboard" : "/register"} className="rounded-full bg-brass px-7 py-3.5 font-atelier text-sm font-semibold text-ink shadow-[0_10px_40px_-10px_rgba(255,179,71,0.55)] transition-colors hover:bg-alabaster">
              {signedIn ? nav("dashboard") : t("start")}
            </Link>
            <a href="#anatomy" className="font-atelier text-sm text-alabaster underline decoration-brass/70 underline-offset-[6px] hover:decoration-alabaster">
              {t("explore")}
            </a>
          </motion.div>
        </div>

        <div
          className="relative mx-auto aspect-[4/5] w-full max-w-[26rem] [perspective:1400px]"
          role="img"
          aria-label={t("stackLabel")}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            px.set((e.clientX - r.left) / r.width - 0.5);
            py.set((e.clientY - r.top) / r.height - 0.5);
          }}
          onPointerEnter={() => setHover(true)}
          onPointerLeave={() => {
            px.set(0);
            py.set(0);
            setHover(false);
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 1.4, ease: EASE, delay: 0.2 }}
            style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
            className="absolute inset-0"
          >
            <motion.div style={{ y: backY, rotate: backR, z: -60 }} className={cn(PAPER, "absolute inset-[6%] rounded-sm bg-[#ece4d6]")}>
              <div className="grid h-full place-items-center text-brass/40">
                <Lotus className="h-24 w-48" />
              </div>
            </motion.div>
            <motion.div style={{ y: midY, rotate: midR, z: -30 }} className={cn(PAPER, "absolute inset-[4%] rounded-sm bg-[#f6f1e8]")}>
              <div className="flex h-full flex-col justify-end gap-2 p-8 font-atelier text-xs tracking-[0.18em] text-stone uppercase">
                <span>{c("sampleDate")}</span>
                <span className="text-brass">{c("nekath", { time: c("sampleTime") })}</span>
              </div>
            </motion.div>
            <motion.div style={{ y: frontY }} className={cn(PAPER, "absolute inset-0 overflow-hidden rounded-sm text-[clamp(13px,3.4vw,17px)]")}>
              <InviteFace
                together={c("together")}
                names={c("sampleNames")}
                request={c("request")}
                date={c("sampleDate")}
                nekath={c("nekath", { time: c("sampleTime") })}
                venue={c("sampleVenue")}
              />
              {/* Foil sheen that sweeps across on hover. */}
              <motion.div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-[linear-gradient(105deg,transparent,rgba(255,240,200,0.55),transparent)] mix-blend-soft-light"
                animate={{ x: hover ? "420%" : "0%" }}
                transition={{ duration: hover ? 1.2 : 0, ease: EASE }}
              />
            </motion.div>
            <motion.div style={{ y: frontY, z: 40 }} className="absolute -bottom-7 left-1/2 -translate-x-1/2">
              <WaxSeal letters="A&D" className="size-16 text-sm" />
            </motion.div>
          </motion.div>

          <Badge style={{ y: badge1 }} className="-top-4 left-1 md:-left-14" label={t("badgeNekath")} delay={0.9} />
          <Badge style={{ y: badge2 }} className="top-[8%] right-1 md:-right-12" label={t("badgeWhatsapp")} delay={1.05} />
          <Badge style={{ y: badge3 }} className="-bottom-2 left-1 md:-left-20" label={t("badgeRsvp")} delay={1.2} live />
        </div>
      </div>
    </section>
  );
}

function Badge({ label, className, style, delay, live }: { label: string; className: string; style: { y: MotionValue<number> }; delay: number; live?: boolean }) {
  return (
    <motion.div style={style} className={cn("absolute z-10", className)}>
      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: EASE, delay }}
        className="flex items-center gap-2 rounded-full border border-brass/40 bg-alabaster/85 px-4 py-2 font-atelier text-[0.7rem] font-medium tracking-[0.12em] text-ink uppercase shadow-[0_10px_30px_-14px_rgba(23,21,19,0.45)] backdrop-blur"
      >
        <span className={cn("size-1.5 rounded-full", live ? "animate-pulse bg-[#25a35a]" : "bg-brass")} />
        {label}
      </motion.p>
    </motion.div>
  );
}
