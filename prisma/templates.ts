// The pre-made invitation templates, upserted by prisma/seed.ts (which also removes any template not listed here). Validated by src/lib/design/templates.test.ts.
// Text uses {{placeholders}} (see PLACEHOLDERS in src/lib/design/render-html.ts) filled from event data.
import type { z } from "zod";
import type { EventType } from "../src/generated/prisma/enums";
import { PALETTES, type designSchema, type TEMPLATE_STYLES } from "../src/lib/design/schema";

type DesignInput = z.input<typeof designSchema>;
type El = DesignInput["elements"][number];
export type StarterTemplate = {
  key: string;
  name: string;
  eventTypes: EventType[];
  language: "en" | "si" | "ta";
  style: (typeof TEMPLATE_STYLES)[number];
  design: DesignInput;
};

// Compact element builders; text defaults to a centred, full-width line on a 1080px canvas.
const text = (id: string, value: string, y: number, height: number, font: string, size: number, rest: object = {}) =>
  ({ id, type: "text", text: value, x: 90, y, width: 900, height, font, size, color: "text", ...rest }) as El;
const img = (id: string, src: string, x: number, y: number, width: number, height: number, rest: object = {}) =>
  ({ id, type: "image", src, x, y, width, height, ...rest }) as El;
const shape = (id: string, kind: "rect" | "ellipse" | "line", x: number, y: number, width: number, height: number, rest: object = {}) =>
  ({ id, type: "shape", shape: kind, x, y, width, height, ...rest }) as El;

const portrait = (language: StarterTemplate["language"], palette: keyof typeof PALETTES, elements: El[]): DesignInput => ({
  version: 1,
  width: 1080,
  height: 1512,
  language,
  palette: PALETTES[palette],
  background: { type: "color", color: "background" },
  elements,
});

// "Live" templates: each pairs a card (every line editable in the editor) with an entrance guests see first,
// and its own choreography: `enter` is how an element arrives, `enterDelay` when (seconds after the entrance).
const sparkle = (id: string, x: number, y: number, size: number, enterDelay: number) =>
  img(id, "/templates/sticker-sparkle.svg", x, y, size, size, { enter: "pop", enterDelay, loop: "shimmer" });
const corner = (id: string, x: number, y: number, rotation: number) =>
  img(id, "/templates/sticker-corner.svg", x, y, 170, 170, { rotation, enter: "fade", enterDelay: 0.25 });

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    // Entrance: tall emerald doors with a gold seal swing open onto light, with sound; then this card arrives
    // from depth and its lines appear one by one under falling sparkles.
    key: "wedding-royal-doors",
    name: "Royal Doors",
    eventTypes: ["WEDDING", "ENGAGEMENT", "HOMECOMING"],
    language: "en",
    style: "classic",
    design: {
      ...portrait("en", "emerald", [
        shape("panel", "rect", 70, 70, 940, 1372, { fill: "secondary", opacity: 0.45, radius: 36, enter: "zoom" }),
        shape("frame", "rect", 70, 70, 940, 1372, { stroke: "primary", strokeWidth: 3, radius: 36, enter: "zoom" }),
        shape("frame-inner", "rect", 94, 94, 892, 1324, { stroke: "primary", strokeWidth: 1, radius: 24, opacity: 0.7, enter: "zoom", enterDelay: 0.1 }),
        corner("corner-tl", 100, 100, 0),
        corner("corner-tr", 810, 100, 90),
        corner("corner-br", 810, 1242, 180),
        corner("corner-bl", 100, 1242, 270),
        img("rings", "/templates/sticker-rings.svg", 455, 175, 170, 120, { enter: "drop", enterDelay: 0.45, loop: "float" }),
        text("intro", "Together with their families", 335, 60, "Cormorant Garamond", 40, { italic: true, enter: "rise", enterDelay: 0.8 }),
        text("names", "{{hostNames}}", 405, 270, "Great Vibes", 124, { color: "primary", lineHeight: 1.05, enter: "blur", enterDelay: 1.1 }),
        img("divider", "/templates/sticker-divider.svg", 340, 690, 400, 60, { enter: "wipe", enterDelay: 1.6 }),
        text("invite", "request the pleasure of your company\nas they begin their new life together", 775, 120, "Cormorant Garamond", 38, { enter: "rise", enterDelay: 1.8 }),
        text("date", "{{date}}", 945, 60, "Playfair Display", 44, { bold: true, color: "primary", enter: "rise", enterDelay: 2.1 }),
        text("time", "{{time}}", 1012, 50, "Cormorant Garamond", 38, { enter: "rise", enterDelay: 2.25 }),
        text("nekath", "Auspicious time {{nekath}}", 1066, 50, "Cormorant Garamond", 32, { italic: true, color: "primary", enter: "rise", enterDelay: 2.4 }),
        text("venue", "{{venue}}", 1150, 60, "Playfair Display", 40, { enter: "rise", enterDelay: 2.6 }),
        text("address", "{{address}}", 1215, 100, "Cormorant Garamond", 32, { enter: "rise", enterDelay: 2.75 }),
        sparkle("sparkle-1", 250, 215, 46, 1.3),
        sparkle("sparkle-2", 790, 250, 34, 1.5),
        sparkle("sparkle-3", 517, 1335, 46, 3),
      ]),
      effect: "sparkles",
      entrance: "doors",
    },
  },
];
