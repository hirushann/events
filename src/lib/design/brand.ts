// Brand kit: one palette, heading/body fonts and a monogram per event, applied to every design.
import { z } from "zod";
import { FONTS, PALETTES, type Design, type DesignDoc, type FontFamily, type TextElement } from "./schema";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "invalidColor");
const font = z.enum(Object.keys(FONTS) as [FontFamily, ...FontFamily[]]);

export const brandKitSchema = z.object({
  palette: z.object({ primary: hex, secondary: hex, text: hex, background: hex }),
  headingFont: font,
  bodyFont: font,
  monogram: z.object({ text: z.string().trim().max(12, "tooLong"), font }),
});
export type BrandKit = z.output<typeof brandKitSchema>;

export const DEFAULT_BRAND_KIT: BrandKit = {
  palette: PALETTES.ivoryGold,
  headingFont: "Playfair Display",
  bodyFont: "Lora",
  monogram: { text: "", font: "Great Vibes" },
};

export function readBrandKit(json: unknown): BrandKit | null {
  const parsed = brandKitSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

/** Initials for a default monogram: "Amaya & Dinuk" → "A & D". */
export const initials = (names: string[]) => names.map((n) => n.trim()[0]?.toUpperCase()).filter(Boolean).join(" & ");

// Text without a role: large text is a heading. Sinhala/Tamil fonts are kept for text in those scripts.
const HEADING_SIZE = 56;
const roleOf = (el: TextElement) => el.role ?? (el.size >= HEADING_SIZE ? "heading" : "body");

export function applyBrandKitToPage(page: Design, kit: BrandKit): Design {
  return {
    ...page,
    palette: kit.palette,
    elements: page.elements.map((el) => {
      if (el.type !== "text") return el;
      // Keep script-specific fonts (Sinhala/Tamil text would fall back otherwise); the kit's fonts are for Latin text.
      const scriptFont = FONTS[el.font].script !== "latin";
      const role = roleOf(el);
      if (role === "monogram") return kit.monogram.text ? { ...el, text: kit.monogram.text, font: kit.monogram.font } : el;
      if (scriptFont) return el;
      return { ...el, font: role === "heading" ? kit.headingFont : kit.bodyFont };
    }),
  };
}

export const applyBrandKit = (doc: DesignDoc, kit: BrandKit): DesignDoc => ({ ...doc, pages: doc.pages.map((p) => applyBrandKitToPage(p, kit)) });

/**
 * Starting kit for an event without one: the page's own colours and fonts (largest text = heading, the most used
 * other font = body), so applying it without edits changes nothing unexpected.
 */
export function kitFromPage(page: Design, names: string[]): BrandKit {
  const texts = page.elements.filter((el): el is TextElement => el.type === "text" && FONTS[el.font].script === "latin");
  const heading = [...texts].sort((a, b) => b.size - a.size)[0];
  const counts = new Map<FontFamily, number>();
  for (const el of texts) if (el !== heading) counts.set(el.font, (counts.get(el.font) ?? 0) + 1);
  const body = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  return {
    palette: page.palette,
    headingFont: heading?.font ?? DEFAULT_BRAND_KIT.headingFont,
    bodyFont: body ?? DEFAULT_BRAND_KIT.bodyFont,
    monogram: { text: initials(names), font: DEFAULT_BRAND_KIT.monogram.font },
  };
}
