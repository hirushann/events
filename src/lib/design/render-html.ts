// Design JSON -> HTML string. The single renderer for the editor preview, template thumbnails
// and the server-side PNG/PDF export (headless Chromium), so all three look the same.
// Inputs are Zod-validated (colours are hex, fonts allowlisted, numbers bounded); text and URLs are escaped here.
import { type Design, type DesignElement, type FontFamily, type Palette, type PageEffect } from "./schema";

export const PLACEHOLDERS = ["hostNames", "eventTitle", "date", "time", "venue", "address", "nekath"] as const;
export type PlaceholderData = Partial<Record<(typeof PLACEHOLDERS)[number], string>>;

// Always loaded so Sinhala/Tamil names render inside Latin-font templates (and vice versa).
const FALLBACK_FONTS: FontFamily[] = ["Noto Sans Sinhala", "Noto Sans Tamil"];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const px = (n: number) => `${Math.round(n * 100) / 100}px`;

/**
 * Replaces {{placeholders}} with event data. Returns null when the text has placeholders and all of
 * them are empty (e.g. "Nekath: {{nekath}}" for a function without one) so the line is hidden.
 */
export function fillText(text: string, data: PlaceholderData): string | null {
  let used = 0;
  let filled = 0;
  const out = text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) => {
    if (!(PLACEHOLDERS as readonly string[]).includes(key)) return match;
    used++;
    const value = data[key as keyof PlaceholderData] ?? "";
    if (value) filled++;
    return value;
  });
  return used > 0 && filled === 0 ? null : out;
}

// Text never shrinks below this share of its designed size; past that it overflows as it always did.
export const FIT_MIN = 0.4;
export const FIT_STEP = 0.95;

/**
 * Shrinks text that is too big for its box until it fits: a long pair of names in a template's {{hostNames}}
 * box wraps onto more lines at a smaller size instead of spilling over its neighbours, and a long word is not
 * cut in two. Run it wherever the HTML is on screen, again once fonts have loaded (it starts from the designed
 * size each time). Keep it self-contained (no imports, no outer variables): it is also inlined as a string (FIT_TEXT_JS).
 */
export function fitDesignText(root: ParentNode): void {
  const boxes = root.querySelectorAll<HTMLElement>("[data-fit]");
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    const span = box.firstElementChild as HTMLElement | null;
    let size = parseFloat(box.getAttribute("data-fit") || "");
    if (!span || !size || !box.clientWidth) continue;
    const min = size * 0.4;
    box.style.fontSize = size + "px";
    box.style.overflowWrap = "normal";
    while (size > min && (span.offsetHeight > box.clientHeight + 1 || span.scrollWidth > box.clientWidth + 1)) {
      size = Math.max(min, size * 0.95);
      box.style.fontSize = Math.round(size * 100) / 100 + "px";
    }
    if (span.scrollWidth > box.clientWidth + 1) box.style.overflowWrap = "anywhere";
  }
}
/** The same, as script text for pages that show a card without a bundle (the guest page, the PNG/PDF export). */
export const FIT_TEXT_JS = `(${fitDesignText.toString()})(document)`;

/** The event details a text draws on, in order of appearance (known placeholders only). */
export function usedPlaceholders(text: string): (typeof PLACEHOLDERS)[number][] {
  const keys = [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]);
  return [...new Set(keys)].filter((k): k is (typeof PLACEHOLDERS)[number] => (PLACEHOLDERS as readonly string[]).includes(k));
}

export function fontsUsed(design: Design): FontFamily[] {
  const fonts = design.elements.flatMap((el) => (el.type === "text" ? [el.font] : []));
  return [...new Set([...fonts, ...FALLBACK_FONTS])];
}

const color = (c: string | null, palette: Palette) => (c ? (c in palette ? palette[c as keyof Palette] : c) : "transparent");

function elementHtml(el: DesignElement, palette: Palette, data: PlaceholderData, src: (s: string) => string): string {
  const box = `position:absolute;left:${px(el.x)};top:${px(el.y)};width:${px(el.width)};height:${px(el.height)};transform:rotate(${el.rotation}deg);opacity:${el.opacity};box-sizing:border-box`;
  const id = `data-id="${esc(el.id)}"`;

  if (el.type === "text") {
    const text = fillText(el.text, data);
    if (text === null) return "";
    const font = [el.font, ...FALLBACK_FONTS].map((f) => `'${f}'`).join(",");
    const generic = /Sans|Montserrat|Poppins|Catamaran|Yaldevi/.test(el.font) ? "sans-serif" : "serif";
    const style = [
      box,
      "display:flex;flex-direction:column;justify-content:center",
      `font-family:${font},${generic}`,
      `font-size:${px(el.size)}`,
      `font-weight:${el.bold ? 700 : 400}`,
      `font-style:${el.italic ? "italic" : "normal"}`,
      `text-transform:${el.uppercase ? "uppercase" : "none"}`,
      `color:${color(el.color, palette)}`,
      `text-align:${el.align}`,
      `line-height:${el.lineHeight}`,
      `letter-spacing:${px(el.letterSpacing)}`,
      "white-space:pre-wrap;overflow-wrap:anywhere",
    ].join(";");
    return `<div ${id} data-fit="${el.size}" style="${style}"><span>${esc(text)}</span></div>`;
  }

  if (el.type === "image") {
    return `<div ${id} style="${box}"><img src="${esc(src(el.src))}" alt="" style="display:block;width:100%;height:100%;object-fit:${el.fit};border-radius:${px(el.radius)}"></div>`;
  }

  // Lines are thin rects painted in the stroke colour.
  const fill = el.shape === "line" ? (el.stroke ?? el.fill) : el.fill;
  const border = el.shape !== "line" && el.stroke && el.strokeWidth ? `border:${px(el.strokeWidth)} solid ${color(el.stroke, palette)};` : "";
  const radius = el.shape === "ellipse" ? "50%" : px(el.radius);
  return `<div ${id} style="${box};background:${color(fill, palette)};${border}border-radius:${radius}"></div>`;
}

// ─── Motion (guest page and editor preview only) ───

const ENTER_SECONDS = 0.9;

/** Keyframes for every animation; scoped to [data-design] and dropped entirely for reduced motion. */
// The .da-e/.da-l wrappers are 0x0 (children overflow them): a full-card box made every animated element a
// card-sized GPU layer, ~60 MB each on a 3x phone, which killed Safari on iPhones.
export const ANIMATION_CSS = `
[data-design] .da-e,[data-design] .da-l{position:absolute;top:0;left:0;width:0;height:0;pointer-events:none}
[data-design] .da-e{animation:${ENTER_SECONDS}s cubic-bezier(.2,.7,.2,1) both}
[data-design] .da-l{animation:3.2s ease-in-out infinite alternate both}
[data-design] .da-e-fade{animation-name:da-fade}[data-design] .da-e-rise{animation-name:da-rise}[data-design] .da-e-drop{animation-name:da-drop}[data-design] .da-e-zoom{animation-name:da-zoom}
[data-design] .da-e-pop{animation-name:da-pop}[data-design] .da-e-slideLeft{animation-name:da-slideLeft}[data-design] .da-e-slideRight{animation-name:da-slideRight}
[data-design] .da-e-blur{animation-name:da-blur}[data-design] .da-e-wipe{animation-name:da-wipe;animation-duration:1.2s}
[data-design] .da-l-float{animation-name:da-float}[data-design] .da-l-pulse{animation-name:da-pulse}[data-design] .da-l-sway{animation-name:da-sway}
[data-design] .da-l-shimmer{animation-name:da-shimmer}[data-design] .da-l-spin{animation-name:da-spin;animation-duration:14s;animation-timing-function:linear;animation-direction:normal}
@keyframes da-fade{from{opacity:0}}
@keyframes da-rise{from{opacity:0;translate:0 60px}}
@keyframes da-drop{from{opacity:0;translate:0 -60px}}
@keyframes da-zoom{from{opacity:0;scale:.8}}
@keyframes da-pop{0%{opacity:0;scale:.4}60%{opacity:1;scale:1.08}100%{scale:1}}
@keyframes da-slideLeft{from{opacity:0;translate:-140px 0}}
@keyframes da-slideRight{from{opacity:0;translate:140px 0}}
@keyframes da-blur{from{opacity:0;filter:blur(18px)}}
@keyframes da-wipe{from{clip-path:var(--da-from)}to{clip-path:var(--da-to)}}
@keyframes da-float{to{translate:0 -16px}}
@keyframes da-pulse{to{scale:1.05}}
@keyframes da-sway{from{rotate:-3deg}to{rotate:3deg}}
@keyframes da-shimmer{to{opacity:.55}}
@keyframes da-spin{to{rotate:360deg}}
[data-design] .da-fx{position:absolute;inset:0;pointer-events:none;overflow:hidden}
[data-design] .da-p{position:absolute;top:-6%;animation:da-fall linear infinite both}
[data-design] .da-p-rise{top:auto;bottom:-6%;animation-name:da-up}
[data-design] .da-p-twinkle{animation:da-twinkle 2.6s ease-in-out infinite both}
@keyframes da-fall{to{translate:var(--dx) 1700px;rotate:var(--r)}}
@keyframes da-up{0%{opacity:0}15%{opacity:.9}to{opacity:0;translate:var(--dx) -1500px}}
@keyframes da-twinkle{0%,100%{opacity:0;scale:.3}50%{opacity:1;scale:1}}
[data-design][data-paused] *{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){[data-design] .da-e,[data-design] .da-l,[data-design] .da-p{animation:none!important}[data-design] .da-fx{display:none}}`;

/** Wraps one element's HTML in its entrance and loop layers, pivoting on the element's centre. */
function animated(el: DesignElement, inner: string): string {
  if (!inner || (el.enter === "none" && el.loop === "none")) return inner;
  const origin = `transform-origin:${px(el.x + el.width / 2)} ${px(el.y + el.height / 2)}`;
  let html = inner;
  if (el.loop !== "none") {
    const delay = el.enterDelay + (el.enter === "none" ? 0 : ENTER_SECONDS);
    html = `<div class="da-l da-l-${el.loop}" style="${origin};animation-delay:${delay}s">${html}</div>`;
  }
  if (el.enter !== "none") {
    // Wipe reveals the element's own box left to right (a little slack for rotation and descenders).
    const pad = 0.15 * Math.max(el.width, el.height);
    const [t, l, b, r] = [el.y - pad, el.x - pad, el.y + el.height + pad, el.x + el.width + pad].map(px);
    const wipe = el.enter === "wipe" ? `;--da-from:polygon(${l} ${t},${l} ${t},${l} ${b},${l} ${b});--da-to:polygon(${l} ${t},${r} ${t},${r} ${b},${l} ${b})` : "";
    html = `<div class="da-e da-e-${el.enter}" style="${origin};animation-delay:${el.enterDelay}s${wipe}">${html}</div>`;
  }
  return html;
}

// Deterministic "random" spread, so the server and browser draw the same particles.
const spread = (i: number, k: number) => ((i * 9301 + k * 49297) % 233280) / 233280;
const HEART = `<svg viewBox="0 0 24 22" width="100%" height="100%"><path d="M12 21.4 10.6 20C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.6 11.5L12 21.4Z" fill="currentColor"/></svg>`;

function effectHtml(effect: PageEffect, design: Design): string {
  if (effect === "none") return "";
  const p = design.palette;
  const colours = effect === "confetti" ? [p.primary, p.secondary, "#f2b134", "#4cb7a5", "#e2617b"] : [p.primary, p.secondary];
  const count = effect === "sparkles" ? 16 : 18;
  const particles = Array.from({ length: count }, (_, i) => {
    const left = spread(i, 1) * 100;
    const delay = -(spread(i, 2) * 10).toFixed(2); // negative: already mid-way when the card appears
    const dur = (8 + spread(i, 3) * 7).toFixed(2);
    const c = colours[i % colours.length];
    const dx = `${Math.round((spread(i, 4) - 0.5) * 360)}px`;
    if (effect === "sparkles") {
      const size = 18 + spread(i, 5) * 22;
      return `<span class="da-p da-p-twinkle" style="top:${(spread(i, 6) * 96).toFixed(1)}%;left:${left.toFixed(1)}%;width:${px(size)};height:${px(size)};background:${c};clip-path:polygon(50% 0,61% 39%,100% 50%,61% 61%,50% 100%,39% 61%,0 50%,39% 39%);animation-delay:${delay / 3}s"></span>`;
    }
    if (effect === "hearts") {
      const size = 26 + spread(i, 5) * 26;
      return `<span class="da-p da-p-rise" style="left:${left.toFixed(1)}%;width:${px(size)};height:${px(size)};color:${c};--dx:${dx};animation-duration:${dur}s;animation-delay:${delay}s">${HEART}</span>`;
    }
    const [w, h, radius] = effect === "petals" ? [22 + spread(i, 5) * 16, 30 + spread(i, 5) * 20, "80% 0 80% 0"] : [14, 24, "2px"];
    return `<span class="da-p" style="left:${left.toFixed(1)}%;width:${px(w)};height:${px(h)};background:${c};border-radius:${radius};opacity:.85;--dx:${dx};--r:${Math.round(spread(i, 7) * 720 - 360)}deg;animation-duration:${dur}s;animation-delay:${delay}s"></span>`;
  });
  return `<div class="da-fx" aria-hidden="true">${particles.join("")}</div>`;
}

/**
 * Root <div> of exactly design.width × design.height CSS px. `resolveSrc` lets the server swap
 * bundled /templates/ art for data URIs so headless Chromium needs no access to the app.
 * With `animate`, entrances, loops and the page effect are included (the page must also load ANIMATION_CSS);
 * without it (exports, thumbnails) the output is exactly the still card.
 */
export function designToHtml(
  design: Design,
  data: PlaceholderData,
  resolveSrc: (src: string) => string = (s) => s,
  { animate = false }: { animate?: boolean } = {},
): string {
  const { palette, background: bg } = design;
  const bgImage =
    bg.type === "image"
      ? `<img src="${esc(resolveSrc(bg.src))}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`
      : "";
  const parts = design.elements.map((el) => {
    const html = elementHtml(el, palette, data, resolveSrc);
    return animate ? animated(el, html) : html;
  });
  // Sparkles, petals and confetti drift behind the words, never across them: the effect layer sits just under
  // the lowest text (art below it stays below; with no text at all it goes on top).
  const firstText = design.elements.findIndex((el) => el.type === "text");
  parts.splice(firstText < 0 ? parts.length : firstText, 0, animate ? effectHtml(design.effect, design) : "");
  return `<div data-design style="position:relative;overflow:hidden;width:${design.width}px;height:${design.height}px;background:${color(bg.color, palette)}">${bgImage}${parts.join("")}</div>`;
}

/** The text a card shows (for subsetting its web fonts to just those characters). */
export function designText(design: Design, data: PlaceholderData): string {
  const text = design.elements.flatMap((el) => (el.type === "text" ? [fillText(el.text, data) ?? ""] : [])).join("");
  return text + text.toUpperCase() + "0123456789"; // CSS uppercase needs the capitals too
}
