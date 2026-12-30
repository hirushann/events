"use client";

import { Volume2, VolumeX } from "lucide-react";
import { AnimatePresence, domAnimation, LazyMotion, m, MotionConfig } from "motion/react";
import Image from "next/image";
import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ComponentType, type CSSProperties } from "react";
import { onEarlyTap } from "./early-tap";
import { playDoorsSound } from "./entrance-sound";
import { sceneKind, type SceneKind, type SceneTone } from "./scene-kind";
import type { SceneFilm } from "@/lib/guest-media";
import type { SceneProps } from "./scenes";

export type CardImage = { src: string; width: number; height: number };
// Same `sizes` for the envelope and the page so both use one download.
export const CARD_SIZES = "(max-width: 480px) 92vw, 440px";

const noSubscribe = () => () => {};
const can3d = () => typeof CSS !== "undefined" && CSS.supports("perspective", "1px") && CSS.supports("transform-style", "preserve-3d");

export type EntranceKind = "envelope" | "doors" | "gateway" | SceneKind | "none";
// three.js is only downloaded by guests of a template that uses it. If the download fails, fall back to the doors.
const Gateway = lazy(() => import("./gateway").catch(() => ({ default: GatewayFailed })));
function GatewayFailed({ onFail }: { onFail: () => void }) {
  useEffect(onFail, [onFail]);
  return <></>;
}
// The illustrated scenes (lamp, betel, airmail) share one chunk. If its download fails, the plain envelope opens instead.
const Scene = lazy<ComponentType<SceneProps & { onFail: () => void }>>(() => import("./scenes").catch(() => ({ default: GatewayFailed })));
type ScenePalette = { primary: string; secondary: string; background: string };
type Labels = { open: string; openLabel: string; mute: string; unmute: string; dear: string | null };

/**
 * Full-screen entrance over the page. "envelope": tapping it opens the flap, slides the card up and fades away.
 * "doors": tall 3D doors swing open onto a burst of light, with synthesised sound (see Doors below);
 * without CSS 3D it becomes "envelope".
 * "gateway": a WebGL scene the camera flies through (gateway.tsx); without WebGL it becomes "doors".
 * "lamp", "betel", "airmail", "ribbon", "seal": illustrated scenes the guest takes part in (scenes.tsx). The last
 * two are drawn in `tone`: a styled page's own colours, so the scene and the page behind it are one piece.
 * "none": no entrance; the card is the show. Music then waits for the sound button.
 * The tap is also the user gesture browsers require before audio can play.
 * Without JS the <noscript> style in GuestView hides it so the page stays readable.
 */
export function Envelope({
  card,
  title,
  labels,
  musicUrl,
  storageKey,
  latin,
  entrance = "envelope",
  palette,
  tone,
  film,
}: {
  card: CardImage | null;
  title: string;
  labels: Labels;
  musicUrl: string | null;
  storageKey: string;
  latin: boolean;
  entrance?: EntranceKind;
  palette?: ScenePalette;
  tone?: SceneTone;
  /** Photographs or a clip for this entrance, when it has them (the ribbon and the seal): shown instead of the drawing. */
  film?: SceneFilm;
}) {
  const [opened, setState] = useState<"closed" | "opening" | "open">("closed");
  // Opened before on this device (an inline script set the attribute before paint): start open. Read as an
  // external store so hydration uses the server's "closed" and then switches without a mismatch.
  const seen = useSyncExternalStore(noSubscribe, () => document.documentElement.hasAttribute("data-envelope-seen"), () => false);
  const state = seen || entrance === "none" ? "open" : opened;
  // Without an entrance there is no tap to start the music with, so it starts muted.
  const [muted, setMuted] = useState(entrance === "none");
  const [cardFailed, setCardFailed] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const synth = useRef<((muted: boolean) => void) | null>(null);
  // A plain "Open invitation" button appears after a few seconds, for anyone the scene leaves unsure what to do.
  const [skip, setSkip] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSkip(true), 5000);
    return () => clearTimeout(timer);
  }, []);
  const [noWebgl, setNoWebgl] = useState(false);
  const [noArt, setNoArt] = useState(false);
  const art = noArt ? null : sceneKind(entrance);
  const gateway = entrance === "gateway" && !!palette && !noWebgl;
  // The doors are CSS 3D. A browser without it would show them flat and stuck, so it gets the paper envelope.
  const flat = useSyncExternalStore(noSubscribe, () => !can3d(), () => false);
  const doors = (entrance === "doors" || (entrance === "gateway" && noWebgl)) && !!palette && !flat;
  const scene = doors || gateway || !!art;

  // Keep the page behind the envelope from scrolling until it's open.
  // Also: a live (animated) card waits behind the envelope until it opens (see LiveCard in guest-view).
  useEffect(() => {
    const root = document.documentElement;
    root.style.overflow = state === "open" ? "" : "hidden";
    // Safari tints its status and tool bars from the page background: keep them dark behind a dark scene.
    root.style.backgroundColor = state !== "open" && scene ? "#050505" : "";
    root.toggleAttribute("data-envelope-closed", state !== "open");
    // Keyboard and screen-reader users can't wander into the page hidden behind the envelope.
    // (Not when the entrance itself sits inside <main>, as on the host's template preview.)
    // No :has() selector here: it throws in Safari before 15.4.
    const found = document.querySelector<HTMLElement>("main");
    const main = found?.querySelector("[data-envelope]") ? null : found;
    if (main) main.inert = state !== "open";
    return () => {
      root.style.overflow = "";
      root.style.backgroundColor = "";
      root.removeAttribute("data-envelope-closed");
      if (main) main.inert = false;
    };
  }, [state, scene]);

  function open() {
    if (state !== "closed") return;
    setState("opening");
    audio.current?.play().catch(() => setMuted(true));
    try {
      if (scene) synth.current = playDoorsSound(!musicUrl, !!art);
    } catch {} // sound is a nicety: an old browser's Web Audio must not stop the doors opening
    try {
      localStorage.setItem(storageKey, "1");
    } catch {}
    // A timer rather than onAnimationComplete: with reduced motion the animations are skipped (so no wait either).
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => {
      setState("open");
      // Focus lands on the invitation's title instead of being lost on <body>.
      requestAnimationFrame(() => document.getElementById("guest-title")?.focus({ preventScroll: true }));
    }, reduced ? 0 : art && film ? FILM_MS : scene ? DOORS_MS : 1300);
  }

  // A tap from before this code was running (see early-tap.ts). The lamp takes its own: that tap lights the first wick.
  const openNow = useEffectEvent(open);
  useEffect(() => (art === "lamp" ? undefined : onEarlyTap(() => openNow())), [art]);

  function toggleMute() {
    const el = audio.current;
    if (el) {
      el.muted = !muted;
      if (muted) el.play().catch(() => {});
    }
    synth.current?.(!muted);
    setMuted(!muted);
  }

  const opening = state === "opening";

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        {musicUrl && <audio ref={audio} src={musicUrl} loop preload="none" />}
        <AnimatePresence>
          {state !== "open" && doors && (
            <Doors key="doors" opening={opening} title={title} labels={labels} latin={latin} palette={palette} onOpen={open} />
          )}
          {state !== "open" && gateway && (
            <m.div
              key="gateway"
              data-envelope
              data-state={opening ? "opening" : "closed"}
              className="gw"
              style={{ "--dp": palette.primary } as CSSProperties}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7 }}
            >
              <style href="entrance-gateway" precedence="default">
                {GATEWAY_CSS}
              </style>
              <Suspense fallback={<SceneLoading title={title} dear={labels.dear} />}>
                <Gateway opening={opening} duration={DOORS_MS - 200} palette={palette} onFail={() => setNoWebgl(true)} />
              </Suspense>
              <button type="button" onClick={open} aria-label={labels.dear ? `${labels.dear} ${labels.openLabel}` : labels.openLabel} className="gw-btn">
                <span className="gw-title">
                  {labels.dear && <span className="gw-dear">{labels.dear}</span>}
                  {title}
                </span>
                <span className={latin ? "gw-hint gw-hint-latin" : "gw-hint"}>{labels.open}</span>
              </button>
              <span aria-hidden className="gw-flash" />
            </m.div>
          )}
          {state !== "open" && art && (
            <m.div
              key="scene"
              data-envelope
              data-state={opening ? "opening" : "closed"}
              className="gw"
              data-film={film ? "" : undefined}
              // The ribbon and the seal end on the page's own colour instead of a flash of light, when the page has one.
              style={tone && (art === "ribbon" || art === "seal") ? ({ "--gw-flash": tone.ground } as CSSProperties) : undefined}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7 }}
            >
              <style href="entrance-gateway" precedence="default">
                {GATEWAY_CSS}
              </style>
              <Suspense fallback={<SceneLoading title={title} dear={labels.dear} />}>
                <Scene kind={art} tone={tone} film={film} opening={opening} title={title} dear={labels.dear} hint={labels.open} openLabel={labels.dear ? `${labels.dear} ${labels.openLabel}` : labels.openLabel} latin={latin} onOpen={open} onFail={() => setNoArt(true)} />
              </Suspense>
              <span aria-hidden className="gw-flash" />
            </m.div>
          )}
          {state !== "open" && !scene && (
            <m.div
              key="envelope"
              data-envelope
              className="fixed inset-0 z-50 grid place-items-center bg-[#faf8f5] p-6"
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
            >
              <button
                type="button"
                onClick={open}
                aria-label={labels.dear ? `${labels.dear} ${labels.openLabel}` : labels.openLabel}
                className="grid cursor-pointer justify-items-center gap-8 rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-[#143d32]/40 focus-visible:ring-offset-8 focus-visible:ring-offset-[#faf8f5]"
              >
                {labels.dear && <span className="font-card text-3xl text-[#171513]">{labels.dear}</span>}
                <div className="relative aspect-[4/3] w-[min(82vw,360px)]" style={{ perspective: 900 }}>
                  <div className="absolute inset-0 rounded-md bg-[#cdb68f] shadow-2xl" />
                  {/* The card sits inside; only its top shows until it slides out. */}
                  <m.div
                    className="absolute inset-x-[7%] top-[6%] z-[1] h-[90%] overflow-hidden rounded-sm shadow-md"
                    animate={{ y: opening ? "-58%" : "0%" }}
                    transition={{ delay: 0.45, duration: 0.7, ease: "easeOut" }}
                  >
                    {card && !cardFailed ? (
                      <Image src={card.src} width={card.width} height={card.height} sizes={CARD_SIZES} preload alt="" className="w-full" onError={() => setCardFailed(true)} />
                    ) : (
                      <div className="grid h-full place-items-center bg-white p-4 text-center font-card text-2xl text-[#171513]">{title}</div>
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
                {/* Spacing and capitals only for Latin script: they break Sinhala/Tamil vowel signs. */}
                <span className={latin ? "text-sm tracking-[0.2em] text-[#6b5b45] uppercase" : "text-lg text-[#6b5b45]"}>{labels.open}</span>
              </button>
            </m.div>
          )}
        </AnimatePresence>
        {state === "closed" && skip && (
          <button
            type="button"
            onClick={open}
            data-envelope
            className="fixed bottom-[max(0.9rem,env(safe-area-inset-bottom))] left-1/2 z-[55] min-h-11 -translate-x-1/2 animate-in rounded-full border border-white/40 bg-white/95 px-5 text-sm font-semibold whitespace-nowrap text-[#143d32] shadow-lg fade-in"
          >
            {labels.openLabel}
          </button>
        )}
        {(musicUrl || scene) && state !== "closed" && (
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

/** While a scene's code downloads: the names and a small pulse, so the screen is never blank. */
function SceneLoading({ title, dear }: { title: string; dear: string | null }) {
  return (
    <div className="gw-btn" style={{ cursor: "default", color: "#ffe9b8" }}>
      <span className="gw-title">
        {dear && <span className="gw-dear">{dear}</span>}
        {title}
      </span>
      <span className="gw-load" aria-hidden>
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

// How long the doors (or gateway) scene runs after the tap, before the page takes over.
const DOORS_MS = 2700;
// A photographed opening plays a three-second clip (scripts/guest-media.mjs cuts it to that), then the page.
const FILM_MS = 3700;

// The page chrome over the gateway's canvas: the names at the top, the hint at the bottom, a flash at the end.
const GATEWAY_CSS = `
.gw{position:fixed;inset:0;z-index:50;overflow:hidden;background:#05080f;color:var(--dp)}
.gw-btn{position:absolute;inset:0;display:grid;grid-template-rows:1fr auto;justify-items:center;padding:14vh 1.5rem max(12vh,5rem);cursor:pointer;outline:none;color:inherit;text-align:center;transition:opacity .6s}
.gw-title{display:grid;gap:.5rem;font-family:var(--font-cormorant),Georgia,"Times New Roman",serif;font-weight:500;font-size:1.75rem;line-height:1.25;text-shadow:0 2px 16px #000}
.gw-dear{font-size:1.05rem;opacity:.85}
.gw-hint{font-size:1.125rem;text-shadow:0 2px 10px #000;animation:gw-glow 1.8s ease-in-out infinite alternate}
.gw-hint-latin{font-size:.8rem;letter-spacing:.3em;text-transform:uppercase}
.gw-btn:focus-visible .gw-hint{outline:2px solid var(--dp);outline-offset:8px;border-radius:4px}
.gw-flash{position:absolute;inset:0;background:var(--gw-flash,#fffaf0);opacity:0;pointer-events:none;transition:opacity .7s ease-in 1.85s}
.gw[data-state=opening] .gw-btn{opacity:0}
.gw[data-state=opening] .gw-flash{opacity:1}
.gw[data-film] .gw-flash{transition-delay:2.9s}
@keyframes gw-glow{from{opacity:.7}to{opacity:1}}
.gw-load{display:flex;gap:.5rem}
.gw-load i{width:.5rem;height:.5rem;border-radius:50%;background:currentColor;animation:gw-dot 1s ease-in-out infinite alternate}
.gw-load i:nth-child(2){animation-delay:.2s}
.gw-load i:nth-child(3){animation-delay:.4s}
@keyframes gw-dot{from{opacity:.25;transform:scale(.8)}to{opacity:1;transform:scale(1.15)}}
@media (prefers-reduced-motion:reduce){.gw *{animation:none!important;transition:none!important}}
`;

// Plain CSS (not utilities) so the scene can use keyframes, 3D transforms and the card's own colours.
// color-mix() lines come second: browsers without it keep the solid colour before them.
const DOORS_CSS = `
.dr{position:fixed;inset:0;z-index:50;display:grid;place-items:center;overflow:hidden;padding:1.5rem;color:var(--dp);background:#04140f;background:radial-gradient(120% 90% at 50% 42%,color-mix(in srgb,var(--db) 60%,#000) 0%,color-mix(in srgb,var(--db) 10%,#000) 72%)}
.dr-btn{position:relative;display:grid;justify-items:center;gap:1.75rem;cursor:pointer;border-radius:1rem;outline:none;color:inherit}
.dr-btn:focus-visible{box-shadow:0 0 0 3px var(--dp)}
.dr-dear{font-family:var(--font-cormorant),Georgia,"Times New Roman",serif;font-size:1.5rem;text-shadow:0 2px 12px #000;transition:opacity .5s}
.dr-portal{position:relative;display:block;width:min(74vw,330px,46vh);aspect-ratio:3/4.5;border-radius:999px 999px 6px 6px;box-shadow:0 0 0 3px var(--dp),0 0 0 9px #0006,0 0 0 10px var(--dp),0 30px 80px #000,0 0 70px #e0b84f55;transition:transform 1.2s cubic-bezier(.7,0,.3,1) 1.3s}
.dr-clip{position:absolute;inset:0;display:block;overflow:hidden;border-radius:inherit;perspective:1100px;clip-path:inset(0 round 999px 999px 6px 6px)}
.dr-light{position:absolute;inset:0;background:radial-gradient(70% 55% at 50% 58%,#fffdf3 0,#ffe9a8 38%,var(--dp) 72%,#6d4f0f 100%)}
.dr-rays{position:absolute;inset:-45%;background:repeating-conic-gradient(from 0deg at 50% 55%,#fff9 0 4deg,transparent 4deg 15deg);mix-blend-mode:screen;opacity:.55;animation:dr-spin 36s linear infinite}
.dr-leaf{position:absolute;top:0;bottom:0;width:50%;transition:transform 1.6s cubic-bezier(.65,0,.2,1) .35s,filter 1.6s .35s;background:linear-gradient(90deg,#0005,transparent 18%,#ffffff14 48%,transparent 78%,#0006),repeating-linear-gradient(90deg,transparent 0 19px,#00000014 19px 20px),linear-gradient(180deg,var(--ds),var(--db))}
.dr-leaf-l{left:0;transform-origin:left center;box-shadow:inset -1px 0 0 #000a}
.dr-leaf-r{right:0;transform-origin:right center;box-shadow:inset 1px 0 0 #000a}
.dr-panel{position:absolute;left:16%;right:14%;border:1.5px solid var(--dp);opacity:.85;box-shadow:inset 3px 3px 8px #000a,inset -1px -1px 2px #ffffff26,0 1px 0 #ffffff1f}
.dr-leaf-r .dr-panel{left:14%;right:16%}
.dr-panel-t{top:13%;height:42%;border-radius:999px 0 0 0}
.dr-leaf-r .dr-panel-t{border-radius:0 999px 0 0}
.dr-panel-b{bottom:6%;height:33%}
.dr-handle{position:absolute;top:50%;right:7%;width:5%;height:15%;border-radius:99px;background:linear-gradient(90deg,#6d4f0f,var(--dp) 35%,#fff6c9 50%,var(--dp) 65%,#6d4f0f);box-shadow:0 2px 6px #000b}
.dr-leaf-r .dr-handle{right:auto;left:7%}
.dr-seam{position:absolute;top:0;bottom:0;left:50%;width:2px;margin-left:-1px;background:#fff3c4;box-shadow:0 0 14px 3px #ffe9a8;animation:dr-glow 2.4s ease-in-out infinite alternate}
.dr-seal{position:absolute;top:50%;left:50%;display:grid;place-items:center;width:25%;aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);font:700 .95rem Georgia,"Times New Roman",serif;color:#3d2b05;background:radial-gradient(circle at 35% 30%,#fff6c9,var(--dp) 48%,#6d4f0f 100%);box-shadow:0 5px 16px #000c,inset 0 0 0 3px #ffffff40,inset 0 0 0 6px #6d4f0f55;transition:transform .7s cubic-bezier(.5,0,.2,1),opacity .6s .1s;animation:dr-breathe 2.4s ease-in-out infinite alternate}
.dr-hint{font-size:1.125rem;text-shadow:0 2px 10px #000;animation:dr-glow 1.8s ease-in-out infinite alternate;transition:opacity .4s}
.dr-hint-latin{font-size:.8rem;letter-spacing:.3em;text-transform:uppercase}
.dr-dust{position:absolute;bottom:-3%;width:5px;height:5px;border-radius:50%;background:#ffe9a8;box-shadow:0 0 8px 2px #e0b84f99;opacity:0;animation:dr-rise linear infinite;pointer-events:none}
.dr-flash{position:absolute;inset:0;background:#fffaf0;opacity:0;pointer-events:none;transition:opacity .8s ease-in 1.75s}
.dr[data-state=opening] .dr-leaf-l{transform:rotateY(84deg);filter:brightness(1.5)}
.dr[data-state=opening] .dr-leaf-r{transform:rotateY(-84deg);filter:brightness(1.5)}
.dr[data-state=opening] .dr-seal{transform:translate(-50%,-50%) scale(1.9) rotate(120deg);opacity:0;animation:none}
.dr[data-state=opening] .dr-seam,.dr[data-state=opening] .dr-hint,.dr[data-state=opening] .dr-dear{opacity:0;animation:none}
.dr[data-state=opening] .dr-portal{transform:scale(7)}
.dr[data-state=opening] .dr-flash{opacity:1}
@keyframes dr-spin{to{rotate:360deg}}
@keyframes dr-glow{from{opacity:.45}to{opacity:1}}
@keyframes dr-breathe{from{box-shadow:0 5px 16px #000c,inset 0 0 0 3px #ffffff40,inset 0 0 0 6px #6d4f0f55,0 0 0 0 #ffe9a800}to{box-shadow:0 5px 16px #000c,inset 0 0 0 3px #ffffff40,inset 0 0 0 6px #6d4f0f55,0 0 26px 6px #ffe9a8aa}}
@keyframes dr-rise{0%{opacity:0;translate:0 0}12%{opacity:.9}100%{opacity:0;translate:var(--dx) -105vh}}
@media (prefers-reduced-motion:reduce){.dr *{animation:none!important;transition:none!important}.dr-dust{display:none}}
`;

// Fixed pseudo-random spread, so server and client render the same dust.
const DUST = Array.from({ length: 16 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  "--dx": `${((i * 53) % 60) - 30}px`,
  animationDuration: `${7 + ((i * 29) % 8)}s`,
  animationDelay: `${-((i * 17) % 12)}s`,
  scale: `${0.5 + ((i * 13) % 10) / 10}`,
}));

/**
 * The "doors" entrance: a lit archway with two carved doors, a seal on the seam and gold dust in the air.
 * On the tap the seal breaks, the doors swing inwards in 3D, and the view pushes through into the light.
 */
function Doors({ opening, title, labels, latin, palette, onOpen }: { opening: boolean; title: string; labels: Labels; latin: boolean; palette: ScenePalette; onOpen: () => void }) {
  // "Amaya & Dinuk" -> "A&D". Other scripts get a star: cutting their first letter can split a syllable.
  const initials = latin ? title.split(/\s*(?:&|\band\b)\s*/i).map((part) => part.trim().charAt(0).toUpperCase()).filter(Boolean).slice(0, 2).join("&") : "";
  const leaf = (side: "l" | "r") => (
    <span className={`dr-leaf dr-leaf-${side}`}>
      <span className="dr-panel dr-panel-t" />
      <span className="dr-panel dr-panel-b" />
      <span className="dr-handle" />
    </span>
  );
  return (
    <m.div
      data-envelope
      data-state={opening ? "opening" : "closed"}
      className="dr"
      style={{ "--dp": palette.primary, "--ds": palette.secondary, "--db": palette.background } as CSSProperties}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7 }}
    >
      <style href="entrance-doors" precedence="default">
        {DOORS_CSS}
      </style>
      {DUST.map((style, i) => (
        <span key={i} aria-hidden className="dr-dust" style={style as CSSProperties} />
      ))}
      <button type="button" onClick={onOpen} aria-label={labels.dear ? `${labels.dear} ${labels.openLabel}` : labels.openLabel} className="dr-btn">
        {labels.dear && <span className="dr-dear">{labels.dear}</span>}
        <span aria-hidden className="dr-portal">
          {/* The arch is cut with clip-path: iOS Safari ignores overflow + border-radius for 3D children. */}
          <span className="dr-clip">
            <span className="dr-light" />
            <span className="dr-rays" />
            {leaf("l")}
            {leaf("r")}
            <span className="dr-seam" />
          </span>
          <span className="dr-seal">{initials || "✦"}</span>
        </span>
        <span className={latin ? "dr-hint dr-hint-latin" : "dr-hint"}>{labels.open}</span>
      </button>
      <span aria-hidden className="dr-flash" />
    </m.div>
  );
}
