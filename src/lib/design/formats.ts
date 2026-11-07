// Design formats and "Adapt to format": copy a design into another size and reflow its elements.
import type { Design, DesignDoc, DesignElement } from "./schema";

export const FORMATS = {
  card: { width: 1080, height: 1512 }, // 5×7 in portrait (prints at 216 dpi)
  save_the_date: { width: 1080, height: 1350 }, // 4:5, also the best-fitting feed post
  story: { width: 1080, height: 1920 }, // 9:16 WhatsApp status / Instagram story
  square: { width: 1080, height: 1080 },
  thank_you: { width: 1512, height: 1080 }, // 7×5 in landscape
} as const;
export type FormatKey = keyof typeof FORMATS;
export const FORMAT_KEYS = Object.keys(FORMATS) as [FormatKey, ...FormatKey[]];
export const isFormat = (v: unknown): v is FormatKey => typeof v === "string" && v in FORMATS;

const round = (n: number) => Math.round(n * 10) / 10;

/**
 * Reflows one page into a new size. Elements keep their position relative to the page (by centre) and scale by the
 * smaller of the two ratios so nothing distorts; full-width bands stay full width. Text sizes scale with the content.
 */
export function adaptPage(page: Design, width: number, height: number): Design {
  const sx = width / page.width;
  const sy = height / page.height;
  const s = Math.min(sx, sy);

  const elements = page.elements.map((el): DesignElement => {
    const fullWidth = el.width >= page.width * 0.9;
    const fullHeight = el.height >= page.height * 0.9;
    const w = fullWidth ? el.width * sx : el.width * s;
    const h = fullHeight ? el.height * sy : el.height * s;
    const cx = (el.x + el.width / 2) * sx;
    const cy = (el.y + el.height / 2) * sy;
    const box = { x: round(cx - w / 2), y: round(cy - h / 2), width: round(Math.max(1, w)), height: round(Math.max(1, h)) };
    if (el.type === "text") return { ...el, ...box, size: Math.max(6, round(el.size * s)), letterSpacing: round(el.letterSpacing * s) };
    if (el.type === "shape") return { ...el, ...box, strokeWidth: round(el.strokeWidth * s), radius: round(el.radius * s) };
    return { ...el, ...box, radius: round(el.radius * s) };
  });
  return { ...page, width, height, elements };
}

export const adaptDoc = (doc: DesignDoc, format: FormatKey): DesignDoc => ({
  version: 2,
  pages: doc.pages.map((p) => adaptPage(p, FORMATS[format].width, FORMATS[format].height)),
});
