import { ANIMATION_CSS, FIT_TEXT_JS } from "@/lib/design/render-html";
import { BootScript } from "./boot-script";

// Holds the card's animations while the envelope is closed (the attribute is set below and cleared by Envelope),
// and hides it so its layers cost no memory behind the entrance scene.
// After a scene entrance (doors, gateway) the card itself arrives from depth, tilted, as if carried through the doorway.
const LIVE_CARD_CSS = `${ANIMATION_CSS}
html[data-envelope-closed] [data-live-card],html[data-envelope-closed] [data-live-card] *{animation-play-state:paused!important}
html[data-envelope-closed] [data-live-card]{visibility:hidden}
[data-live-card]:not([data-entrance=envelope]){animation:lc-arrive 1.5s cubic-bezier(.2,.7,.2,1) both}
@keyframes lc-arrive{from{opacity:0;transform:perspective(1100px) translate3d(0,60px,-420px) rotateX(28deg)}}
@media (prefers-reduced-motion:reduce){[data-live-card]{animation:none!important}}`;

/**
 * The invitation as live HTML, for cards that move. The design is laid out at its own width and scaled to
 * the column by a few lines of inline script (before first paint; no bundle). Fonts are cut to the card's text.
 */
export function LiveCard({ title, width, height, html, fontsUrl, entrance }: { title: string; width: number; height: number; html: string; fontsUrl: string; entrance: string }) {
  const fit = `(()=>{const b=document.currentScript.previousElementSibling;const f=()=>b.clientWidth&&b.style.setProperty("--s",b.clientWidth/${width});f();const t=()=>${FIT_TEXT_JS};t();document.fonts&&document.fonts.addEventListener("loadingdone",t);new ResizeObserver(f).observe(b);if(document.querySelector("[data-envelope]"))document.documentElement.setAttribute("data-envelope-closed","")})()`;
  return (
    <>
      <link rel="stylesheet" href={fontsUrl} precedence="default" />
      <style href="live-card" precedence="default">
        {LIVE_CARD_CSS}
      </style>
      <div
        data-live-card
        data-entrance={entrance}
        suppressHydrationWarning // the inline script below sets --s before hydration
        role="img"
        aria-label={title}
        className="relative mx-auto w-full max-w-[440px] overflow-hidden rounded-lg shadow-lg"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {/* suppressHydrationWarning: the script below shrinks text to fit before hydration, and the browser writes
            `data-design` back as `data-design=""`, so the markup never matches the string letter for letter. */}
        <div suppressHydrationWarning style={{ width, transformOrigin: "0 0", transform: "scale(var(--s, 0.38))" }} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <BootScript js={fit} />
    </>
  );
}
