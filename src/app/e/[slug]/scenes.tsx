"use client";

// Illustrated entrances the guest takes part in. Loaded on demand (see Envelope), so other cards don't pay for them.
//  - lamp:    a brass oil lamp in the dark; touching each wick lights it, and the last one opens the invitation.
//  - betel:   a sheaf of betel leaves on a brass tray, as invitations are handed over; a touch fans them open.
//  - airmail: an airmail envelope with stamps and a postmark; a touch tears the strip and the letter slides out.
//  - ribbon:  a sheer bow tied across the screen; a touch pulls it loose and the ribbon falls away.
//  - seal:    an envelope closed with a wax seal; a touch breaks the seal, the flap lifts and the letter rises.
//    These two are drawn in the page's own colours (`tone`), so a styled page and its opening are one piece.
// All artwork is inline SVG and CSS: no image downloads. The flash and fade-out belong to Envelope.
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { WIDE_SCREEN, type SceneFilm } from "@/lib/guest-media";
import { onEarlyTap } from "./early-tap";
import { DEFAULT_TONE, type SceneKind, type SceneTone } from "./scene-kind";

export type SceneProps = Props;
type Props = { kind: SceneKind; tone?: SceneTone; film?: SceneFilm; opening: boolean; title: string; dear: string | null; hint: string; openLabel: string; latin: boolean; onOpen: () => void };

const CSS = `
.sn{position:absolute;inset:0;display:grid;grid-template-rows:auto 1fr auto;justify-items:center;align-items:center;gap:1rem;padding:max(7vh,2.5rem) 1.25rem max(10vh,5rem);text-align:center;color:#f0d79a;-webkit-tap-highlight-color:transparent}
.sn-title{display:grid;gap:.4rem;font-family:var(--font-cormorant),Georgia,"Times New Roman",serif;font-weight:500;font-size:clamp(1.35rem,6vw,1.9rem);line-height:1.25;text-shadow:0 2px 14px #000;transition:opacity .8s}
.sn-dear{font-size:.62em;opacity:.85}
.sn-hint{font-size:1.15rem;text-shadow:0 2px 10px #000;animation:sn-glow 1.8s ease-in-out infinite alternate;transition:opacity .4s;background:none;border:0;color:inherit;cursor:pointer;padding:.75rem 1rem;border-radius:.75rem}
.sn-hint:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.sn-hint-latin{font-size:.9rem;letter-spacing:.22em;text-transform:uppercase}
.sn-art{display:block;width:auto;height:auto;max-width:100%;max-height:100%;min-height:0;overflow:visible}
.sn[data-opening] .sn-hint{opacity:0;animation:none}
@keyframes sn-glow{from{opacity:.72}to{opacity:1}}

/* lamp */
.sn-lamp{background:radial-gradient(60% 45% at 50% 46%,rgba(255,170,60,calc(var(--lit)*.2)) 0,transparent 70%),radial-gradient(120% 90% at 50% 50%,#1a0f06 0,#050302 75%);transition:background 1s}
.sn-lamp .sn-title{color:#ffe9b8}
.sn-lamp .sn-hint{color:#ffe9b8}
.lp-flame{transform-box:fill-box;transform-origin:50% 100%;transform:scale(.1);opacity:0;transition:transform .5s cubic-bezier(.3,1.6,.5,1),opacity .3s}
.lp-on .lp-flame{transform:none;opacity:1;animation:lp-flicker 1.1s ease-in-out infinite alternate}
.lp-halo{opacity:0;transition:opacity .8s}
.lp-on .lp-halo{opacity:.55;animation:sn-glow 1.4s ease-in-out infinite alternate}
.lp-wick,.lp-bowl{cursor:pointer}
/* An unlit wick asks to be touched: a soft ring breathes around it. */
.lp-ring{transform-box:fill-box;transform-origin:50% 50%;animation:lp-pulse 1.6s ease-out infinite}
.lp-on .lp-ring{display:none}
@keyframes lp-pulse{0%{transform:scale(.55);opacity:.95}100%{transform:scale(1.5);opacity:0}}
.lp-body{filter:brightness(calc(.72 + var(--lit)*.1));transition:filter 1s}
@keyframes lp-flicker{0%{transform:scale(1,1) skewX(0)}40%{transform:scale(.94,1.06) skewX(2deg)}70%{transform:scale(1.05,.95) skewX(-3deg)}100%{transform:scale(.97,1.04) skewX(1deg)}}
.sn-lamp[data-opening] .lp-halo{opacity:1;transition:opacity 1s}

/* betel */
.sn-betel{background:radial-gradient(90% 60% at 50% 60%,#4a2c14 0,#1c1007 70%,#0c0603 100%);cursor:pointer;border:0;font:inherit}
.bt-leaf{transform-origin:160px 338px;transform:rotate(calc(var(--a)*.07));transition:transform 1.2s cubic-bezier(.3,1.35,.5,1) var(--d)}
.sn-betel[data-opening] .bt-leaf{transform:rotate(var(--a))}
.bt-card{transform-box:fill-box;transform-origin:50% 100%;transform:translateY(46px) scale(.7);opacity:0;transition:transform 1.2s cubic-bezier(.2,.9,.3,1) .55s,opacity .5s .55s}
.sn-betel[data-opening] .bt-card{transform:translateY(-34px) scale(1.12);opacity:1}
.bt-sheaf{animation:bt-breathe 3.2s ease-in-out infinite alternate;transform-origin:160px 338px}
.sn-betel[data-opening] .bt-sheaf{animation:none}
@keyframes bt-breathe{from{transform:rotate(-1.2deg)}to{transform:rotate(1.2deg)}}

/* airmail */
.sn-airmail{background:radial-gradient(100% 70% at 50% 45%,#3b4a63 0,#1a2231 70%,#0d121b 100%);cursor:pointer;border:0;font:inherit;color:#e9eef7}
.am-env{transform-origin:50% 50%;transform:rotate(-3deg);animation:am-rest 3.6s ease-in-out infinite alternate}
.sn-airmail[data-opening] .am-env{animation:none}
.am-strip{transform-box:fill-box;transform-origin:0 100%;transition:transform .7s cubic-bezier(.5,0,.8,.4),opacity .5s .25s}
.sn-airmail[data-opening] .am-strip{transform:translate(60px,-46px) rotate(14deg);opacity:0}
.am-letter{transition:transform 1.3s cubic-bezier(.2,.9,.3,1) .5s}
.sn-airmail[data-opening] .am-letter{transform:translateY(-150px)}
@keyframes am-rest{from{transform:rotate(-3.6deg)}to{transform:rotate(-2.4deg)}}

/* ribbon: the solid background comes first for browsers without color-mix() */
.sn-ribbon{background:var(--tg);background:linear-gradient(90deg,transparent calc(50% - 1px),#0000002e 50%,transparent calc(50% + 1px)),radial-gradient(120% 80% at 50% 38%,var(--tl) 0,var(--tg) 68%,color-mix(in srgb,var(--tg) 72%,#000) 100%);cursor:pointer;border:0;font:inherit;color:var(--tp)}
.sn-ribbon .sn-title,.sn-ribbon .sn-hint{text-shadow:0 1px 10px #0008}
.rb-bow{transform-origin:180px 170px;animation:rb-sway 3.4s ease-in-out infinite alternate}
.rb-loop,.rb-knot,.rb-tail,.rb-band{transform-origin:180px 170px}
.rb-loop{transition:transform .75s cubic-bezier(.6,0,.4,1),opacity .3s .5s}
.rb-knot{transition:transform .4s .45s,opacity .3s .5s}
.rb-tail{transition:transform 1.25s cubic-bezier(.5,0,.9,.5) .55s}
.rb-band{transform-origin:-10px 170px;transition:transform 1.5s cubic-bezier(.45,0,.8,.45) .65s}
.sn-ribbon[data-opening] .rb-bow{animation:none}
.sn-ribbon[data-opening] .rb-loop{transform:scale(.08) rotate(30deg);opacity:0}
.sn-ribbon[data-opening] .rb-knot{transform:scale(.2);opacity:0}
.sn-ribbon[data-opening] .rb-tail{transform:translate(-30px,760px) rotate(-14deg)}
.sn-ribbon[data-opening] .rb-band{transform:translate(-30px,760px) rotate(84deg)}
.sn-ribbon[data-opening] .sn-title{opacity:0}
@keyframes rb-sway{from{transform:rotate(-1.4deg)}to{transform:rotate(1.4deg)}}

/* seal */
.sn-seal{background:var(--tp);background:radial-gradient(110% 80% at 50% 42%,#fff 0,var(--tp) 46%,color-mix(in srgb,var(--tp) 80%,var(--tg)) 100%);cursor:pointer;border:0;font:inherit;color:var(--tg)}
.sn-seal .sn-title,.sn-seal .sn-hint{text-shadow:none}
.sl-env{animation:sl-float 3.6s ease-in-out infinite alternate}
.sn-seal[data-opening] .sl-env{animation:none}
.sl-wax{transform-origin:180px 138px;transition:transform .4s cubic-bezier(.5,0,.2,1),opacity .35s .05s}
.sn-seal[data-opening] .sl-wax{transform:scale(1.5) rotate(40deg);opacity:0}
.sl-flap{transform-origin:180px 2px;transition:transform .4s cubic-bezier(.6,0,1,.6) .2s}
.sn-seal[data-opening] .sl-flap{transform:scaleY(0)}
.sl-open{transform-origin:180px 4px;transform:scaleY(0);transition:transform .45s cubic-bezier(0,.5,.3,1) .6s}
.sn-seal[data-opening] .sl-open{transform:none}
.sl-letter{transition:transform 1.15s cubic-bezier(.2,.9,.3,1) .95s}
.sn-seal[data-opening] .sl-letter{transform:translateY(-150px)}
@keyframes sl-float{from{transform:translateY(-3px) rotate(-.8deg)}to{transform:translateY(3px) rotate(.8deg)}}

/* film: a photographed opening. The still fills the screen; the tap plays the clip, or fades to the second still. */
.sn-film{background:#111;cursor:pointer;border:0;font:inherit;color:#fff}
.fm-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.fm-end{opacity:0;transition:opacity 1.4s ease .15s}
.sn-film[data-opening] .fm-end{opacity:1}
.fm-shade{position:absolute;inset:0;background:linear-gradient(180deg,#0006 0,transparent 26%,transparent 68%,#0007 100%);transition:opacity .6s}
.sn-film>.sn-title,.sn-film>.sn-hint,.sn-film>.fm-gap{position:relative}
.sn-film[data-opening] .sn-title,.sn-film[data-opening] .fm-shade{opacity:0}
@media (prefers-reduced-motion:reduce){.sn *{animation:none!important;transition:none!important}}
`;

/** Brass, shaded as a turned cylinder. */
const BRASS = (
  <linearGradient id="sn-brass" x1="0" x2="1">
    <stop offset="0" stopColor="#4d330a" />
    <stop offset=".22" stopColor="#b98a2a" />
    <stop offset=".45" stopColor="#ffe9a3" />
    <stop offset=".6" stopColor="#d9a93a" />
    <stop offset=".82" stopColor="#8a6217" />
    <stop offset="1" stopColor="#3c2706" />
  </linearGradient>
);

const Heading = ({ title, dear }: { title: string; dear: string | null }) => (
  <span className="sn-title">
    {dear && <span className="sn-dear">{dear}</span>}
    {title}
  </span>
);

const WICKS = [
  [70, 127],
  [150, 141],
  [230, 127],
] as const;

function Lamp({ opening, title, dear, hint, openLabel, latin, onOpen }: Omit<Props, "kind">) {
  const [lit, setLit] = useState([false, false, false]);
  const count = lit.filter(Boolean).length;
  const light = (i: number) => {
    if (lit[i]) return;
    const next = lit.map((on, j) => on || j === i);
    setLit(next);
    // The last wick opens the invitation in the same tap: browsers only start sound inside a tap.
    if (next.every(Boolean)) onOpen();
  };
  const lightFirst = useEffectEvent(() => light(0));
  useEffect(() => onEarlyTap(() => lightFirst()), []);
  return (
    <div className="sn sn-lamp" data-opening={opening || undefined} style={{ "--lit": count } as React.CSSProperties}>
      <Heading title={title} dear={dear} />
      <svg className="sn-art" viewBox="0 0 300 420" aria-hidden>
        <defs>
          {BRASS}
          <radialGradient id="lp-fire" cx=".5" cy=".78" r=".62">
            <stop offset="0" stopColor="#fff" />
            <stop offset=".35" stopColor="#ffe58a" />
            <stop offset=".72" stopColor="#ff9d2e" />
            <stop offset="1" stopColor="#ff5a00" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="lp-halo">
            <stop offset="0" stopColor="#ffc56b" stopOpacity=".9" />
            <stop offset="1" stopColor="#ff9d2e" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="150" cy="402" rx="118" ry="10" fill="#000" opacity=".55" />
        <g className="lp-body" fill="url(#sn-brass)">
          {/* foot */}
          <rect x="56" y="384" width="188" height="14" rx="7" />
          <path d="M74 384C88 344 212 344 226 384Z" />
          <rect x="116" y="338" width="68" height="11" rx="5.5" />
          {/* stem, with turned knobs */}
          <rect x="141" y="150" width="18" height="192" />
          <ellipse cx="150" cy="304" rx="24" ry="11" />
          <ellipse cx="150" cy="256" rx="15" ry="8" />
          <ellipse cx="150" cy="208" rx="24" ry="11" />
          <ellipse cx="150" cy="172" rx="13" ry="6" />
          {/* bowl */}
          <path d="M48 124C66 174 234 174 252 124Z" />
          <ellipse cx="150" cy="124" rx="104" ry="15" />
          <ellipse cx="150" cy="124" rx="90" ry="9.5" fill="#241504" />
          <ellipse cx="138" cy="122" rx="52" ry="3.5" fill="#f5c869" opacity=".28" />
          {/* crown */}
          <rect x="144" y="62" width="12" height="60" />
          <ellipse cx="150" cy="98" rx="15" ry="7" />
          <ellipse cx="150" cy="66" rx="11" ry="5" />
          <path d="M150 20C136 40 136 58 150 64C164 58 164 40 150 20Z" />
          {WICKS.map(([x, y]) => (
            <ellipse key={x} cx={x} cy={y} rx="13" ry="6" />
          ))}
        </g>
        {/* The whole bowl is a target: a touch anywhere on it lights the next wick. */}
        <rect className="lp-bowl" x="20" y="30" width="260" height="160" fill="transparent" onClick={() => light(lit.indexOf(false))} />
        {WICKS.map(([x, y], i) => (
          <g key={x} className={lit[i] ? "lp-on" : undefined}>
            <circle className="lp-ring" cx={x} cy={y - 14} r="20" fill="none" stroke="#ffd98a" strokeWidth="2.5" />
            <rect x={x - 1.5} y={y - 9} width="3" height="9" rx="1.5" fill="#efe6cf" />
            <circle className="lp-halo" cx={x} cy={y - 26} r="46" fill="url(#lp-halo)" />
            <path className="lp-flame" d={`M${x} ${y - 6}c-11-13-8-30 0-44c8 14 11 31 0 44Z`} fill="url(#lp-fire)" />
            <circle className="lp-wick" cx={x} cy={y - 18} r="40" fill="transparent" onClick={() => light(i)} />
          </g>
        ))}
      </svg>
      {/* For keyboards and screen readers: each press lights the next wick. */}
      <button type="button" aria-label={openLabel} className={latin ? "sn-hint sn-hint-latin" : "sn-hint"} onClick={() => light(lit.indexOf(false))}>
        {hint}
      </button>
    </div>
  );
}

const LEAVES = [-51, 51, -34, 34, -17, 17, 0];

function Betel({ opening, title, dear, hint, openLabel, latin, onOpen }: Omit<Props, "kind">) {
  return (
    <button type="button" className="sn sn-betel" data-opening={opening || undefined} aria-label={openLabel} onClick={onOpen}>
      <Heading title={title} dear={dear} />
      <svg className="sn-art" viewBox="0 0 320 400" aria-hidden>
        <defs>
          {BRASS}
          <linearGradient id="bt-green" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5fae4d" />
            <stop offset=".55" stopColor="#2f7a35" />
            <stop offset="1" stopColor="#174a22" />
          </linearGradient>
          <linearGradient id="bt-green-b" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4d9a45" />
            <stop offset="1" stopColor="#123d1c" />
          </linearGradient>
        </defs>
        <ellipse cx="160" cy="372" rx="150" ry="14" fill="#000" opacity=".5" />
        {/* tray, back rim */}
        <ellipse cx="160" cy="346" rx="146" ry="28" fill="url(#sn-brass)" />
        <ellipse cx="160" cy="344" rx="128" ry="20" fill="#3a2607" />
        <g className="bt-sheaf">
          {LEAVES.map((a, i) => (
            <g key={a} className="bt-leaf" style={{ "--a": `${a}deg`, "--d": `${i * 0.05}s` } as React.CSSProperties}>
              <g transform="translate(160 338)">
                <path d="M0 0V-36" stroke="#2c5a22" strokeWidth="4" strokeLinecap="round" />
                <path d="M0-34C-30-10-88-42-80-108C-74-170-26-212 0-246C26-212 74-170 80-108C88-42 30-10 0-34Z" fill={i % 2 ? "url(#bt-green-b)" : "url(#bt-green)"} stroke="#0f3317" strokeWidth="1.2" />
                <g fill="none" stroke="#d6efb0" strokeOpacity=".5" strokeLinecap="round">
                  <path d="M0-36V-236" strokeWidth="1.6" />
                  <path d="M0-60C-26-70-56-92-64-128M0-60C26-70 56-92 64-128M0-104C-20-116-42-140-48-172M0-104C20-116 42-140 48-172M0-150C-12-162-24-180-27-200M0-150C12-162 24-180 27-200" strokeWidth="1" />
                </g>
              </g>
            </g>
          ))}
        </g>
        {/* the invitation, lifted out as the leaves part */}
        <g className="bt-card">
          <rect x="104" y="150" width="112" height="150" rx="6" fill="#fbf4e1" stroke="#c9a23c" strokeWidth="2" />
          <rect x="112" y="158" width="96" height="134" rx="3" fill="none" stroke="#c9a23c" strokeWidth=".8" />
          <path d="M160 190c-9-12-25 0-12 13l12 11 12-11c13-13-3-25-12-13Z" fill="#b8323a" />
          <path d="M128 240h64M136 254h48M142 268h36" stroke="#8a7a55" strokeWidth="2" strokeLinecap="round" />
        </g>
        {/* tray, front lip over the stems */}
        <path d="M14 346A146 28 0 0 0 306 346A146 40 0 0 1 14 346Z" fill="url(#sn-brass)" />
        <path d="M30 356A132 26 0 0 0 290 356" fill="none" stroke="#fff2c0" strokeOpacity=".35" strokeWidth="1.5" />
      </svg>
      <span className={latin ? "sn-hint sn-hint-latin" : "sn-hint"}>{hint}</span>
    </button>
  );
}

const Stamp = ({ x, color, children }: { x: number; color: string; children: React.ReactNode }) => (
  <g transform={`translate(${x} 36)`}>
    <rect width="50" height="62" fill="#fffdf6" />
    {/* perforations: dots of the envelope's paper along the stamp's edge */}
    <rect width="50" height="62" fill="none" stroke="#f7f0df" strokeWidth="4" strokeDasharray=".1 5.1" strokeLinecap="round" />
    <rect x="5" y="5" width="40" height="52" fill={color} />
    {children}
    <text x="25" y="53" textAnchor="middle" fontSize="5" letterSpacing=".8" fill="#fff" fontFamily="Georgia,serif">
      SRI LANKA
    </text>
  </g>
);

/** Handwriting size that keeps a long name on the envelope (about half an em per letter, 280 units wide). */
const fit = (words: string) => Math.min(27, 560 / words.length);

function Airmail({ opening, title, dear, hint, openLabel, latin, onOpen }: Omit<Props, "kind">) {
  const hand = `"Snell Roundhand","Segoe Script","Brush Script MT","Apple Chancery",cursive`;
  return (
    <button type="button" className="sn sn-airmail" data-opening={opening || undefined} aria-label={openLabel} onClick={onOpen}>
      <span />
      <svg className="sn-art" viewBox="-10 -150 360 410" aria-hidden>
        <defs>
          <pattern id="am-stripe" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <rect width="40" height="40" fill="#f7f0df" />
            <rect width="10" height="40" fill="#c2332d" />
            <rect x="20" width="10" height="40" fill="#27477a" />
          </pattern>
          <path id="am-ring" d="M196 96a22 22 0 1 1 .01 0" />
        </defs>
        <g className="am-env">
          <rect x="6" y="10" width="340" height="240" rx="6" fill="#000" opacity=".4" />
          {/* the letter inside; it slides up out of the torn edge */}
          <g className="am-letter">
            <rect x="18" y="14" width="304" height="200" rx="3" fill="#fffdf6" stroke="#e2d8bd" />
            <text x="170" y="62" textAnchor="middle" fontSize="16" fill="#c2332d">
              ♥
            </text>
            <text x="170" y="104" textAnchor="middle" fontSize={fit(title)} fill="#27477a" style={{ fontFamily: latin ? hand : "inherit" }}>
              {title}
            </text>
            <path d="M120 124h100" stroke="#c2332d" strokeWidth="1.5" />
          </g>
          {/* the strip that tears off */}
          <g className="am-strip">
            <rect width="340" height="24" rx="6" fill="url(#am-stripe)" />
            <rect x="9" y="9" width="322" height="15" fill="#f7f0df" />
          </g>
          <path d="M0 24h340v210a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6Z" fill="url(#am-stripe)" />
          <path d="M9 24h322v207H9Z" fill="#f7f0df" />
          <path d="M9 24h322" stroke="#8a7a55" strokeWidth="1" strokeDasharray="5 4" />
          <text x="16" y="34" fontSize="6" letterSpacing="1.5" fill="#8a7a55" fontFamily="Georgia,serif">
            ✂ TEAR HERE
          </text>
          <Stamp x={272} color="#b8323a">
            <g fill="#fff" transform="translate(25 30)">
              <path d="M0 12C-9 8-16 2-18-4C-11-4-4 2 0 12ZM0 12C9 8 16 2 18-4C11-4 4 2 0 12ZM0 12C-6 6-9-4-7-14C-2-9 0 0 0 12ZM0 12C6 6 9-4 7-14C2-9 0 0 0 12ZM0 12C-3 2-3-10 0-18C3-10 3 2 0 12Z" />
            </g>
          </Stamp>
          <Stamp x={214} color="#1f6b4f">
            <g fill="#fff" transform="translate(25 40)">
              <path d="M-14 0A14 13 0 0 1 14 0ZM-5-13h10v-5h-10ZM-1.5-18h3L0-30ZM-17 0h34v3h-34Z" />
            </g>
          </Stamp>
          {/* postmark */}
          <g fill="none" stroke="#2b2b2b" strokeOpacity=".6">
            <circle cx="196" cy="74" r="27" strokeWidth="1.4" />
            <circle cx="196" cy="74" r="17" strokeWidth=".8" />
            <path d="M226 62q10-7 20 0t20 0t20 0M226 72q10-7 20 0t20 0t20 0M226 82q10-7 20 0t20 0t20 0" strokeWidth="1.2" />
          </g>
          <text fontSize="5.4" letterSpacing="1.2" fill="#2b2b2b" fillOpacity=".7" fontFamily="Georgia,serif">
            <textPath href="#am-ring" startOffset="2%">
              COLOMBO · SRI LANKA · PAR AVION ·
            </textPath>
          </text>
          <text x="196" y="77" textAnchor="middle" fontSize="8" fill="#2b2b2b" fillOpacity=".7" fontFamily="Georgia,serif">
            ♥
          </text>
          {/* address */}
          <text x="34" y="128" fontSize={fit(dear ?? title)} fill="#1f2a44" style={{ fontFamily: latin ? hand : "inherit" }}>
            {dear ?? title}
          </text>
          <path d="M34 140h190M34 164h150M34 188h110" stroke="#c9bfa3" strokeWidth="1" />
          <g transform="translate(22 196)">
            <rect width="104" height="30" rx="2" fill="#27477a" />
            <text x="52" y="13" textAnchor="middle" fontSize="8" letterSpacing="1.6" fill="#fff" fontFamily="Georgia,serif">
              BY AIR MAIL
            </text>
            <text x="52" y="24" textAnchor="middle" fontSize="7" letterSpacing="1.6" fill="#fff" fontFamily="Georgia,serif" fontStyle="italic">
              PAR AVION
            </text>
          </g>
        </g>
      </svg>
      <span className={latin ? "sn-hint sn-hint-latin" : "sn-hint"}>{hint}</span>
    </button>
  );
}

/** A photographed opening (see src/lib/guest-media.ts): used for the ribbon and the seal when their pictures exist. */
function Film({ film, opening, title, dear, hint, openLabel, latin, onOpen }: Omit<Props, "kind" | "film"> & { film: SceneFilm }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    // Muted and inline, so it may play without the browser asking; if it still refuses, the page simply follows.
    if (opening) video.current?.play().catch(() => {});
  }, [opening]);
  return (
    <button type="button" className="sn sn-film" data-opening={opening || undefined} aria-label={openLabel} onClick={onOpen}>
      <picture>
        {film.posterWide && <source media={WIDE_SCREEN} srcSet={film.posterWide} />}
        <img className="fm-img" src={film.poster} alt="" />
      </picture>
      {film.video ? (
        <video ref={video} className="fm-img" src={film.video} poster={film.poster} muted playsInline preload="auto" />
      ) : (
        film.end && (
          <picture>
            {film.endWide && <source media={WIDE_SCREEN} srcSet={film.endWide} />}
            <img className="fm-img fm-end" src={film.end} alt="" />
          </picture>
        )
      )}
      <span aria-hidden className="fm-shade" />
      <Heading title={title} dear={dear} />
      <span className="fm-gap" />
      <span className={latin ? "sn-hint sn-hint-latin" : "sn-hint"}>{hint}</span>
    </button>
  );
}

const toneVars = (tone: SceneTone = DEFAULT_TONE) => ({ "--tg": tone.ground, "--tl": tone.lit, "--tp": tone.paper }) as React.CSSProperties;
const SCRIPT = `var(--font-script),"Snell Roundhand","Segoe Script","Apple Chancery",cursive`;

/** One side of the bow: the band out to the screen's edge, a tail and a loop. The other side is its mirror image. */
const RibbonSide = () => (
  <>
    <g className="rb-band">
      <path d="M-700 150H184V190H-700Z" fill="url(#rb-silk)" />
      <path d="M-700 156H180M-700 184H180" stroke="#fff" strokeOpacity=".5" strokeWidth="1" />
      {/* a lace edge under the band */}
      <rect x="-700" y="189" width="880" height="9" fill="url(#rb-lace)" />
    </g>
    <g className="rb-tail">
      <path d="M170 180C138 240 82 270 94 330C102 372 68 400 80 452L116 436C104 398 140 372 130 326C122 284 172 244 192 184Z" fill="url(#rb-sheer)" stroke="#fff" strokeOpacity=".55" strokeWidth=".8" />
      {/* the ribbon's other face, where it twists */}
      <path d="M170 180C146 226 104 254 96 298C118 262 160 232 184 186Z" fill="#a9736f" fillOpacity=".3" />
      <path d="M100 340C106 372 82 398 88 438" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" strokeLinecap="round" />
    </g>
    <g className="rb-loop">
      <path d="M180 170C150 108 70 68 30 98C-2 124 6 200 44 228C90 254 150 214 180 170Z" fill="url(#rb-sheer)" stroke="#fff" strokeOpacity=".6" strokeWidth=".8" />
      {/* the far side of the loop, seen through the sheer ribbon */}
      <path d="M166 170C138 136 84 106 52 124C30 138 36 188 58 206C92 224 140 198 166 170Z" fill="#a9736f" fillOpacity=".28" />
      {/* gathers running into the knot */}
      <path d="M176 167C148 146 108 116 58 110M172 171C140 168 100 162 50 164M176 175C150 192 110 216 62 220" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.1" strokeLinecap="round" />
    </g>
  </>
);

function Ribbon({ tone, opening, title, dear, hint, openLabel, latin, onOpen }: Omit<Props, "kind">) {
  return (
    <button type="button" className="sn sn-ribbon" style={toneVars(tone)} data-opening={opening || undefined} aria-label={openLabel} onClick={onOpen}>
      <Heading title={title} dear={dear} />
      <svg className="sn-art" viewBox="0 0 360 470" aria-hidden>
        <defs>
          <pattern id="rb-lace" width="12" height="9" patternUnits="userSpaceOnUse">
            <path d="M0 0h12a6 7 0 0 1-12 0Z" fill="#f3d3ca" fillOpacity=".8" />
            <circle cx="6" cy="3" r="1.1" fill="#b98b86" fillOpacity=".6" />
          </pattern>
          <linearGradient id="rb-silk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff6ee" />
            <stop offset=".5" stopColor="#f0d6cc" />
            <stop offset="1" stopColor="#e2bdb3" />
          </linearGradient>
          <linearGradient id="rb-sheer" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff8f2" stopOpacity=".96" />
            <stop offset=".5" stopColor="#f1d6cd" stopOpacity=".72" />
            <stop offset="1" stopColor="#fbeae1" stopOpacity=".94" />
          </linearGradient>
          <radialGradient id="rb-knot" cx=".4" cy=".35" r=".8">
            <stop offset="0" stopColor="#fffaf5" />
            <stop offset="1" stopColor="#dcb4aa" />
          </radialGradient>
        </defs>
        <g className="rb-bow">
          <RibbonSide />
          <g transform="matrix(-1 0 0 1 360 0)">
            <RibbonSide />
          </g>
          <g className="rb-knot">
            <ellipse cx="180" cy="171" rx="18" ry="24" fill="url(#rb-knot)" stroke="#fff" strokeOpacity=".7" strokeWidth=".8" />
            <path d="M172 155C176 166 176 178 172 189M188 155C184 166 184 178 188 189" fill="none" stroke="#b98b86" strokeOpacity=".45" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        </g>
      </svg>
      <span className={latin ? "sn-hint sn-hint-latin" : "sn-hint"}>{hint}</span>
    </button>
  );
}

function Seal({ tone, opening, title, dear, hint, openLabel, latin, onOpen }: Omit<Props, "kind">) {
  // "Amaya & Dinuk" -> "A&D" pressed into the wax. Other scripts get a star: cutting their first letter can split a syllable.
  const initials = latin ? title.split(/\s*(?:&|\band\b)\s*/i).map((part) => part.trim().charAt(0).toUpperCase()).filter(Boolean).slice(0, 2).join("&") : "";
  const ground = { fill: "var(--tg)" }, lit = { fill: "var(--tl)" }, paper = { fill: "var(--tp)" };
  return (
    <button type="button" className="sn sn-seal" style={toneVars(tone)} data-opening={opening || undefined} aria-label={openLabel} onClick={onOpen}>
      {dear ? <span className="sn-title"><span>{dear}</span></span> : <span />}
      <svg className="sn-art" viewBox="0 -150 360 400" aria-hidden>
        <defs>
          <linearGradient id="sl-shade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".1" />
            <stop offset="1" stopColor="#000" stopOpacity=".22" />
          </linearGradient>
          <radialGradient id="sl-gold" cx=".36" cy=".3" r=".85">
            <stop offset="0" stopColor="#fff3cf" />
            <stop offset=".5" stopColor="#d2ab62" />
            <stop offset="1" stopColor="#8a6424" />
          </radialGradient>
        </defs>
        <g className="sl-env">
          <path d="M30 20h320v214a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8Z" fill="#000" opacity=".16" />
          {/* inside of the envelope */}
          <rect x="20" y="0" width="320" height="226" rx="8" style={ground} />
          <rect x="20" y="0" width="320" height="226" rx="8" fill="#000" opacity=".25" />
          {/* the flap once it has lifted: behind the letter */}
          <g className="sl-open">
            <path d="M20 6L162-118Q180-132 198-118L340 6Z" style={lit} />
            <path d="M20 6L162-118Q180-132 198-118L340 6Z" fill="#000" opacity=".18" />
          </g>
          <g className="sl-letter">
            <rect x="38" y="12" width="284" height="200" rx="4" style={paper} stroke="#00000022" />
            <rect x="48" y="22" width="264" height="180" rx="2" fill="none" style={{ stroke: "var(--tg)" }} strokeOpacity=".35" strokeWidth=".8" />
            <text x="180" y="86" textAnchor="middle" fontSize={Math.min(34, 620 / title.length)} style={{ ...ground, fontFamily: latin ? SCRIPT : "inherit" }}>
              {title}
            </text>
            <path d="M130 108h38M192 108h38M180 102l6 6-6 6-6-6Z" style={{ stroke: "var(--tg)", ...ground }} strokeWidth="1" />
          </g>
          {/* the pocket in front */}
          <path d="M20 10v208a8 8 0 0 0 8 8h304a8 8 0 0 0 8-8V10L180 134Z" style={lit} />
          <path d="M20 10v208a8 8 0 0 0 8 8h304a8 8 0 0 0 8-8V10L180 134Z" fill="url(#sl-shade)" />
          <path d="M22 224L152 110M338 224L208 110" stroke="#000" strokeOpacity=".18" strokeWidth="1.2" />
          {/* the closed flap, pressed with an oval like a blind stamp */}
          <g className="sl-flap">
            <path d="M20 6q0-6 8-6h304q8 0 8 6L200 136q-20 16-40 0Z" style={lit} />
            <path d="M20 6q0-6 8-6h304q8 0 8 6L200 136q-20 16-40 0Z" fill="#fff" opacity=".07" />
            <path d="M24 5L164 133q16 12 32 0L336 5" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth="1.5" />
            <ellipse cx="180" cy="56" rx="24" ry="32" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1" />
            <path d="M180 78V52M180 60c-9-3-12-10-9-16 6 2 9 8 9 16Zm0 0c9-3 12-10 9-16-6 2-9 8-9 16Zm0-10c-4-6-3-12 0-16 3 4 4 10 0 16Z" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="1" />
          </g>
          <g className="sl-wax">
            <path d="M180 108c12-3 22 2 27 11 6 9 5 21-3 29-7 9-19 12-30 8-11-3-20-12-21-23-2-13 9-24 27-25Z" fill="url(#sl-gold)" />
            <circle cx="180" cy="138" r="19" fill="none" stroke="#6d4f0f" strokeOpacity=".45" strokeWidth="1.2" />
            <text x="180" y="143.5" textAnchor="middle" fontSize={initials.length > 1 ? 13 : 16} fontWeight="700" fill="#5a3d08" fontFamily={`Georgia,"Times New Roman",serif`}>
              {initials || "✦"}
            </text>
          </g>
        </g>
      </svg>
      <span className={latin ? "sn-hint sn-hint-latin" : "sn-hint"}>{hint}</span>
    </button>
  );
}

export default function Scene({ kind, film, ...props }: Props) {
  const Drawn = { lamp: Lamp, betel: Betel, airmail: Airmail, ribbon: Ribbon, seal: Seal }[kind];
  return (
    <>
      <style href="entrance-scenes" precedence="default">
        {CSS}
      </style>
      {film ? <Film film={film} {...props} /> : <Drawn {...props} />}
    </>
  );
}
