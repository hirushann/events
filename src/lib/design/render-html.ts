// Design JSON -> HTML string. The single renderer for the editor preview, template thumbnails
// and the server-side PNG/PDF export (headless Chromium), so all three look the same.
// Inputs are Zod-validated (colours are hex, fonts allowlisted, numbers bounded); text and URLs are escaped here.
import { type Design, type DesignElement, type FontFamily, type Palette } from "./schema";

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
    return `<div ${id} style="${style}"><span>${esc(text)}</span></div>`;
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

/**
 * Root <div> of exactly design.width × design.height CSS px. `resolveSrc` lets the server swap
 * bundled /templates/ art for data URIs so headless Chromium needs no access to the app.
 */
export function designToHtml(
  design: Design,
  data: PlaceholderData,
  resolveSrc: (src: string) => string = (s) => s,
): string {
  const { palette, background: bg } = design;
  const bgImage =
    bg.type === "image"
      ? `<img src="${esc(resolveSrc(bg.src))}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`
      : "";
  const elements = design.elements.map((el) => elementHtml(el, palette, data, resolveSrc)).join("");
  return `<div data-design style="position:relative;overflow:hidden;width:${design.width}px;height:${design.height}px;background:${color(bg.color, palette)}">${bgImage}${elements}</div>`;
}
