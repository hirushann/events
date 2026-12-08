// Invitation design JSON. Shared by the editor (client), templates (seed) and the renderer (server).
import { z } from "zod";
import { locales } from "@/i18n/config";

// Google Fonts allowlist: `bold` = the family has a 700 weight. Script tells the editor which fonts suit a language.
export const FONTS = {
  "Playfair Display": { bold: true, script: "latin" },
  "Cormorant Garamond": { bold: true, script: "latin" },
  Lora: { bold: true, script: "latin" },
  "Great Vibes": { bold: false, script: "latin" },
  "Dancing Script": { bold: true, script: "latin" },
  Montserrat: { bold: true, script: "latin" },
  Poppins: { bold: true, script: "latin" },
  "Abhaya Libre": { bold: true, script: "sinhala" },
  "Noto Serif Sinhala": { bold: true, script: "sinhala" },
  "Noto Sans Sinhala": { bold: true, script: "sinhala" },
  Yaldevi: { bold: true, script: "sinhala" },
  "Noto Serif Tamil": { bold: true, script: "tamil" },
  "Noto Sans Tamil": { bold: true, script: "tamil" },
  Catamaran: { bold: true, script: "tamil" },
} as const;
export type FontFamily = keyof typeof FONTS;
const fontNames = Object.keys(FONTS) as [FontFamily, ...FontFamily[]];

export const TEMPLATE_STYLES = ["classic", "modern", "floral", "minimal", "traditional", "playful"] as const;

export const PALETTE_KEYS = ["primary", "secondary", "text", "background"] as const;
export type PaletteKey = (typeof PALETTE_KEYS)[number];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "invalidColor");
// A palette key (so "change palette" recolours everything) or a fixed hex colour.
export const colorSchema = z.union([z.enum(PALETTE_KEYS), hex]);
// Uploaded images (R2, https), bundled template/sticker art under /templates/, or prototype-mode local uploads
// under /uploads/events/<id>/media/<uuid>.<ext>. The renderer also blocks other hosts.
export const imageSrcSchema = z.union([
  z.url({ protocol: /^https$/ }).max(2000),
  z.string().regex(/^\/templates\/[a-z0-9-]+\.(svg|png|jpg|webp)$/),
  z.string().regex(/^\/uploads\/events\/[A-Za-z0-9_-]{1,40}\/media\/[0-9a-f-]{36}\.(png|jpg|webp)$/),
]);

// Motion on the guest page (exports, thumbnails and link previews stay still). Each element can enter once
// (after a delay) and then keep a gentle loop; a page can have one falling effect over everything.
export const ENTER_ANIMATIONS = ["none", "fade", "rise", "drop", "zoom", "pop", "slideLeft", "slideRight", "blur", "wipe"] as const;
export const LOOP_ANIMATIONS = ["none", "float", "pulse", "sway", "shimmer", "spin"] as const;
// How the guest page opens before the card shows: a paper envelope, 3D doors swinging onto light (with sound),
// a WebGL gateway the camera flies through (three.js, loaded only for cards that use it), an illustrated scene
// the guest takes part in (light the lamp, receive the betel sheaf, tear open the airmail), or nothing at all.
export const ENTRANCES = ["envelope", "doors", "gateway", "lamp", "betel", "airmail", "none"] as const;
export const PAGE_EFFECTS = ["none", "petals", "confetti", "sparkles", "hearts"] as const;
export type EnterAnimation = (typeof ENTER_ANIMATIONS)[number];
export type LoopAnimation = (typeof LOOP_ANIMATIONS)[number];
export type PageEffect = (typeof PAGE_EFFECTS)[number];

const box = {
  id: z.string().min(1).max(40),
  x: z.number().min(-4000).max(8000),
  y: z.number().min(-4000).max(8000),
  width: z.number().min(1).max(8000),
  height: z.number().min(1).max(8000),
  rotation: z.number().min(-360).max(360).default(0),
  opacity: z.number().min(0).max(1).default(1),
  // Editor-only (the renderer ignores them): layer name, lock, and group membership.
  name: z.string().max(60).optional(),
  locked: z.boolean().default(false),
  groupId: z.string().max(40).nullable().default(null),
  enter: z.enum(ENTER_ANIMATIONS).default("none"),
  enterDelay: z.number().min(0).max(10).default(0), // seconds after the card appears
  loop: z.enum(LOOP_ANIMATIONS).default("none"),
};

export const textElementSchema = z.object({
  ...box,
  type: z.literal("text"),
  text: z.string().max(1000),
  font: z.enum(fontNames),
  size: z.number().min(6).max(400),
  bold: z.boolean().default(false),
  italic: z.boolean().default(false),
  uppercase: z.boolean().default(false),
  color: colorSchema,
  align: z.enum(["left", "center", "right"]).default("center"),
  lineHeight: z.number().min(0.7).max(3).default(1.25),
  letterSpacing: z.number().min(-10).max(50).default(0),
  // What the brand kit restyles: heading/body font, or the monogram's text and font. Unset = guessed from size.
  role: z.enum(["heading", "body", "monogram"]).optional(),
});

export const imageElementSchema = z.object({
  ...box,
  type: z.literal("image"),
  src: imageSrcSchema,
  fit: z.enum(["cover", "contain"]).default("contain"),
  radius: z.number().min(0).max(4000).default(0),
});

export const shapeElementSchema = z.object({
  ...box,
  type: z.literal("shape"),
  shape: z.enum(["rect", "ellipse", "line"]),
  fill: colorSchema.nullable().default(null),
  stroke: colorSchema.nullable().default(null),
  strokeWidth: z.number().min(0).max(200).default(0),
  radius: z.number().min(0).max(4000).default(0),
});

export const elementSchema = z.discriminatedUnion("type", [textElementSchema, imageElementSchema, shapeElementSchema]);

/** One page (and a template): the original v1 design JSON, unchanged. */
export const designSchema = z.object({
  version: z.literal(1),
  width: z.number().int().min(200).max(4000),
  height: z.number().int().min(200).max(4000),
  language: z.enum(locales),
  palette: z.object({ primary: hex, secondary: hex, text: hex, background: hex }),
  background: z.discriminatedUnion("type", [
    z.object({ type: z.literal("color"), color: colorSchema }),
    z.object({ type: z.literal("image"), src: imageSrcSchema, color: colorSchema }),
  ]),
  elements: z.array(elementSchema).max(80),
  effect: z.enum(PAGE_EFFECTS).default("none"),
  entrance: z.enum(ENTRANCES).default("envelope"), // read from the card's first page
});

/** Whether a page moves at all (the guest page then shows the live card instead of the still image). */
export const hasAnimation = (design: z.output<typeof designSchema>) =>
  design.effect !== "none" || design.elements.some((el) => el.enter !== "none" || el.loop !== "none");

export const MAX_PAGES = 10;

/**
 * A saved design: one or more pages of the same size (card front/back, a story series...). Version 1 documents
 * (a single page) are read as a one-page v2 document, so old rows and templates keep working.
 */
export const designDocSchema = z.preprocess(
  (v) => (v && typeof v === "object" && (v as { version?: unknown }).version === 1 ? { version: 2, pages: [v] } : v),
  z
    .object({ version: z.literal(2), pages: z.array(designSchema).min(1).max(MAX_PAGES) })
    .refine((d) => d.pages.every((p) => p.width === d.pages[0].width && p.height === d.pages[0].height), {
      path: ["pages"],
      message: "pageSize",
    }),
);
export type DesignDoc = z.output<typeof designDocSchema>;

export type Design = z.output<typeof designSchema>; // one page
export type DesignElement = Design["elements"][number];
export type TextElement = z.output<typeof textElementSchema>;
export type Palette = Design["palette"];

// One-click palettes in the editor.
export const PALETTES: Record<string, Palette> = {
  ivoryGold: { primary: "#B08D57", secondary: "#E9DCC3", text: "#3B3127", background: "#FBF7F0" },
  maroonGold: { primary: "#C9A227", secondary: "#7A1F2B", text: "#FFF6E5", background: "#5C0F1C" },
  blush: { primary: "#C46B7C", secondary: "#F4D9DE", text: "#4A2E35", background: "#FFF8F8" },
  sage: { primary: "#6F8B6E", secondary: "#DCE5D5", text: "#2F3A2E", background: "#F7F9F4" },
  navy: { primary: "#D4AF37", secondary: "#2C3E66", text: "#F5F1E8", background: "#16213E" },
  emerald: { primary: "#E0B84F", secondary: "#1F5D4C", text: "#FDF8EC", background: "#0F3D33" },
  sunny: { primary: "#F2994A", secondary: "#56CCF2", text: "#2D2A32", background: "#FFF9E6" },
  mono: { primary: "#111111", secondary: "#E5E5E5", text: "#111111", background: "#FFFFFF" },
  chapel: { primary: "#A88B4C", secondary: "#DCE4EE", text: "#26303D", background: "#FFFFFF" },
};

/**
 * Google Fonts stylesheet for the given families (all allowlisted fonts when omitted). With `text`, Google
 * serves only those characters' glyphs: a few KB instead of whole Sinhala/Tamil fonts on guest pages.
 */
export function fontsCssUrl(families: FontFamily[] = fontNames, text?: string): string {
  const params = [...new Set(families)]
    .sort()
    .map((f) => `family=${f.replace(/ /g, "+")}${FONTS[f].bold ? ":wght@400;700" : ""}`)
    .join("&");
  const subset = text ? `&text=${encodeURIComponent([...new Set(text)].sort().join(""))}` : "";
  return `https://fonts.googleapis.com/css2?${params}&display=block${subset}`;
}
