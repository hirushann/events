"use client";

import { Volume2, VolumeX } from "lucide-react";
import { AnimatePresence, domAnimation, LazyMotion, m, MotionConfig } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export type CardImage = { src: string; width: number; height: number };
// Same `sizes` for the envelope and the page so both use one download.
export const CARD_SIZES = "(max-width: 480px) 92vw, 440px";

type Labels = { open: string; openLabel: string; mute: string; unmute: string };

/**
 * Full-screen envelope over the page; tapping it opens the flap, slides the card up and fades away.
 * The tap is also the user gesture browsers require before audio can play.
 * Without JS the <noscript> style in GuestView hides it so the page stays readable.
 */
export function Envelope({ card, title, labels, musicUrl }: { card: CardImage | null; title: string; labels: Labels; musicUrl: string | null }) {
  const [state, setState] = useState<"closed" | "opening" | "open">("closed");
  const [muted, setMuted] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);

  // Keep the page behind the envelope from scrolling until it's open.
  useEffect(() => {
    document.documentElement.style.overflow = state === "open" ? "" : "hidden";
    return () => void (document.documentElement.style.overflow = "");
  }, [state]);

  function open() {
    if (state !== "closed") return;
    setState("opening");
    audio.current?.play().catch(() => setMuted(true));
    // A timer rather than onAnimationComplete: with reduced motion the animations are skipped.
    setTimeout(() => setState("open"), 1300);
  }

  function toggleMute() {
    const el = audio.current;
    if (!el) return;
    el.muted = !muted;
    if (muted) el.play().catch(() => {});
    setMuted(!muted);
  }

  const opening = state === "opening";

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        {musicUrl && <audio ref={audio} src={musicUrl} loop preload="none" />}
        <AnimatePresence>
          {state !== "open" && (
            <m.div
              key="envelope"
              data-envelope
              className="fixed inset-0 z-50 grid place-items-center bg-[#f7f1e8] p-6"
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
            >
              <button type="button" onClick={open} aria-label={labels.openLabel} className="grid cursor-pointer justify-items-center gap-8 outline-none">
                <div className="relative aspect-[4/3] w-[min(82vw,360px)]" style={{ perspective: 900 }}>
                  <div className="absolute inset-0 rounded-md bg-[#cdb68f] shadow-2xl" />
                  {/* The card sits inside; only its top shows until it slides out. */}
                  <m.div
                    className="absolute inset-x-[7%] top-[6%] z-[1] h-[90%] overflow-hidden rounded-sm shadow-md"
                    animate={{ y: opening ? "-58%" : "0%" }}
                    transition={{ delay: 0.45, duration: 0.7, ease: "easeOut" }}
                  >
                    {card ? (
                      <Image src={card.src} width={card.width} height={card.height} sizes={CARD_SIZES} preload alt="" className="w-full" />
                    ) : (
                      <div className="grid h-full place-items-center bg-white p-4 text-center font-serif text-xl">{title}</div>
                    )}
                  </m.div>
                  {/* Front pocket */}
                  <div
                    className="absolute inset-0 z-[2] rounded-md bg-[#e6d5b5]"
                    style={{ clipPath: "polygon(0 0, 50% 58%, 100% 0, 100% 100%, 0 100%)" }}
                  />
                  {/* Flap: folds back, then drops behind the card */}
                  <m.div
                    className="absolute inset-x-0 top-0 h-[62%] origin-top bg-[#d9c39d]"
                    style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)", zIndex: opening ? 0 : 3 }}
                    animate={{ rotateX: opening ? 180 : 0 }}
                    transition={{ duration: 0.45 }}
                  />
                  <m.span
                    aria-hidden
                    className="absolute top-[52%] left-1/2 z-[4] grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#8c2f39] text-lg text-[#f7e7c6] shadow"
                    animate={{ opacity: opening ? 0 : 1 }}
                  >
                    ♥
                  </m.span>
                </div>
                <span className="text-sm tracking-[0.2em] text-[#6b5b45] uppercase">{labels.open}</span>
              </button>
            </m.div>
          )}
        </AnimatePresence>
        {musicUrl && state !== "closed" && (
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? labels.unmute : labels.mute}
            aria-pressed={muted}
            className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 grid size-11 place-items-center rounded-full bg-white/90 shadow-md"
          >
            {muted ? <VolumeX className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
          </button>
        )}
      </MotionConfig>
    </LazyMotion>
  );
}
