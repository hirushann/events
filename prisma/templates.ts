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

const portrait = (language: StarterTemplate["language"], palette: string | DesignInput["palette"], elements: El[]): DesignInput => ({
  version: 1,
  width: 1080,
  height: 1512,
  language,
  palette: typeof palette === "string" ? PALETTES[palette] : palette,
  background: { type: "color", color: "background" },
  elements,
});

// "Live" templates: each pairs a card (every line editable in the editor) with an entrance guests see first,
// and its own choreography: `enter` is how an element arrives, `enterDelay` when (seconds after the entrance).
const sparkle = (id: string, x: number, y: number, size: number, enterDelay: number) =>
  img(id, "/templates/sticker-sparkle.svg", x, y, size, size, { enter: "pop", enterDelay, loop: "shimmer" });
const corner = (id: string, x: number, y: number, rotation: number) =>
  img(id, "/templates/sticker-corner.svg", x, y, 170, 170, { rotation, enter: "fade", enterDelay: 0.25 });

const flower = (id: string, x: number, y: number, enterDelay: number) =>
  img(id, "/templates/sticker-flower.svg", x, y, 150, 150, { enter: "pop", enterDelay, loop: "sway" });
const frame = (radius: number) => [
  shape("frame", "rect", 70, 70, 940, 1372, { stroke: "primary", strokeWidth: 3, radius, enter: "zoom" }),
  shape("frame-inner", "rect", 94, 94, 892, 1324, { stroke: "primary", strokeWidth: 1, radius: Math.max(0, radius - 12), opacity: 0.7, enter: "zoom", enterDelay: 0.1 }),
];
/** The date, time, (optional) auspicious time, venue and address lines, arriving one after another from `delay`. */
const details = (y: number, head: string, body: string, delay: number, nekath?: string) => {
  const shift = nekath ? 54 : 0;
  return [
    text("date", "{{date}}", y, 60, head, 44, { bold: true, color: "primary", enter: "rise", enterDelay: delay }),
    text("time", "{{time}}", y + 67, 50, body, 38, { enter: "rise", enterDelay: delay + 0.15 }),
    ...(nekath ? [text("nekath", `${nekath} {{nekath}}`, y + 121, 50, body, 32, { color: "primary", enter: "rise", enterDelay: delay + 0.3 })] : []),
    text("venue", "{{venue}}", y + 151 + shift, 60, head, 40, { enter: "rise", enterDelay: delay + 0.5 }),
    text("address", "{{address}}", y + 216 + shift, 100, body, 32, { enter: "rise", enterDelay: delay + 0.65 }),
  ];
};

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
  {
    // Deep crimson doors; a turning kolam between two oil lamps, under falling petals.
    key: "wedding-crimson-mandap",
    name: "Crimson Mandap",
    eventTypes: ["WEDDING", "ENGAGEMENT"],
    language: "en",
    style: "traditional",
    design: {
      ...portrait("en", "maroonGold", [
        ...frame(10),
        img("kolam", "/templates/sticker-kolam.svg", 440, 135, 200, 200, { enter: "zoom", enterDelay: 0.4, loop: "spin" }),
        img("lamp-l", "/templates/sticker-oil-lamp.svg", 190, 180, 110, 132, { enter: "fade", enterDelay: 0.7, loop: "shimmer" }),
        img("lamp-r", "/templates/sticker-oil-lamp.svg", 780, 180, 110, 132, { enter: "fade", enterDelay: 0.7, loop: "shimmer" }),
        text("intro", "With the blessings of our elders", 375, 60, "Lora", 36, { italic: true, enter: "rise", enterDelay: 0.9 }),
        text("names", "{{hostNames}}", 450, 230, "Playfair Display", 92, { bold: true, color: "primary", lineHeight: 1.1, enter: "zoom", enterDelay: 1.2 }),
        img("divider", "/templates/sticker-divider.svg", 340, 700, 400, 60, { enter: "wipe", enterDelay: 1.6 }),
        text("invite", "invite you to grace the auspicious occasion\nof their wedding", 785, 120, "Lora", 36, { enter: "rise", enterDelay: 1.8 }),
        ...details(945, "Playfair Display", "Lora", 2.1, "Auspicious time"),
      ]),
      effect: "petals",
      entrance: "doors",
    },
  },
  {
    // Pale ivory doors edged in gold; a soft, bright card with a garland and flowers.
    key: "wedding-ivory-chapel",
    name: "Ivory Chapel",
    eventTypes: ["WEDDING", "HOMECOMING"],
    language: "en",
    style: "classic",
    design: {
      ...portrait("en", "ivoryGold", [
        shape("panel", "rect", 70, 70, 940, 1372, { fill: "secondary", opacity: 0.35, radius: 40, enter: "zoom" }),
        ...frame(40),
        img("garland", "/templates/leaves.svg", 390, 140, 300, 150, { enter: "drop", enterDelay: 0.45, loop: "sway" }),
        text("intro", "Together with their families", 325, 60, "Cormorant Garamond", 40, { italic: true, enter: "rise", enterDelay: 0.8 }),
        text("names", "{{hostNames}}", 400, 270, "Great Vibes", 124, { color: "primary", lineHeight: 1.05, enter: "blur", enterDelay: 1.1 }),
        img("divider", "/templates/sticker-divider.svg", 340, 690, 400, 60, { enter: "wipe", enterDelay: 1.6 }),
        text("invite", "joyfully invite you to celebrate\ntheir marriage", 775, 120, "Cormorant Garamond", 40, { enter: "rise", enterDelay: 1.8 }),
        ...details(950, "Playfair Display", "Cormorant Garamond", 2.1),
        flower("flower-l", 120, 1240, 2.8),
        flower("flower-r", 810, 1240, 3),
      ]),
      effect: "petals",
      entrance: "doors",
    },
  },
  {
    // Rose doors; a beating heart over handwritten names, with hearts drifting up.
    key: "engagement-blush-promise",
    name: "Blush Promise",
    eventTypes: ["ENGAGEMENT"],
    language: "en",
    style: "floral",
    design: {
      ...portrait("en", "blush", [
        ...frame(36),
        img("heart", "/templates/sticker-heart.svg", 465, 160, 150, 135, { enter: "pop", enterDelay: 0.4, loop: "pulse" }),
        text("intro", "With love and joy", 335, 60, "Lora", 38, { italic: true, enter: "rise", enterDelay: 0.8 }),
        text("names", "{{hostNames}}", 410, 250, "Dancing Script", 112, { bold: true, color: "primary", lineHeight: 1.1, enter: "blur", enterDelay: 1.1 }),
        text("invite", "invite you to share in the happiness\nof their engagement", 720, 120, "Lora", 36, { enter: "rise", enterDelay: 1.6 }),
        shape("rule", "line", 440, 880, 200, 2, { stroke: "primary", strokeWidth: 2, enter: "wipe", enterDelay: 1.9 }),
        ...details(930, "Playfair Display", "Lora", 2.1, "Auspicious time"),
        flower("flower-l", 120, 1240, 2.9),
        flower("flower-r", 810, 1240, 3.1),
      ]),
      effect: "hearts",
      entrance: "doors",
    },
  },
  {
    // Midnight-violet doors that open onto a burst of confetti.
    key: "birthday-confetti-party",
    name: "Confetti Party",
    eventTypes: ["BIRTHDAY", "OTHER"],
    language: "en",
    style: "playful",
    design: {
      ...portrait("en", { primary: "#FFC857", secondary: "#3D2C8D", text: "#FFFFFF", background: "#1C1259" }, [
        img("confetti-top", "/templates/confetti.svg", 0, 40, 1080, 300, { enter: "drop", enterDelay: 0.2 }),
        img("confetti-bottom", "/templates/confetti.svg", 0, 1180, 1080, 300, { rotation: 180, enter: "rise", enterDelay: 0.3 }),
        text("intro", "You're invited to", 370, 60, "Poppins", 40, { enter: "rise", enterDelay: 0.6 }),
        text("title", "{{eventTitle}}", 440, 260, "Poppins", 96, { bold: true, color: "primary", lineHeight: 1.1, enter: "pop", enterDelay: 0.9 }),
        text("cheer", "Come and celebrate with us!", 715, 90, "Dancing Script", 64, { bold: true, enter: "rise", enterDelay: 1.4 }),
        ...details(850, "Poppins", "Poppins", 1.7),
        sparkle("sparkle-1", 150, 400, 44, 1.2),
        sparkle("sparkle-2", 880, 640, 36, 1.5),
      ]),
      effect: "confetti",
      entrance: "doors",
    },
  },
  {
    // Quiet sage doors; a still, simple card with a lotus and a lamp. Nothing falls.
    key: "almsgiving-lotus-blessing",
    name: "Lotus Blessing",
    eventTypes: ["ALMSGIVING", "OTHER"],
    language: "en",
    style: "minimal",
    design: {
      ...portrait("en", "sage", [
        shape("frame", "rect", 70, 70, 940, 1372, { stroke: "primary", strokeWidth: 2, radius: 8, enter: "fade" }),
        img("lotus", "/templates/lotus.svg", 440, 170, 200, 120, { enter: "fade", enterDelay: 0.4, loop: "float" }),
        text("intro", "With gratitude and devotion", 345, 60, "Lora", 36, { italic: true, enter: "fade", enterDelay: 0.8 }),
        text("title", "{{eventTitle}}", 420, 210, "Lora", 76, { bold: true, color: "primary", lineHeight: 1.15, enter: "fade", enterDelay: 1.1 }),
        text("invite", "You and your family are kindly invited\nto join us in this act of merit", 660, 120, "Lora", 36, { enter: "fade", enterDelay: 1.5 }),
        shape("rule", "line", 440, 820, 200, 2, { stroke: "primary", strokeWidth: 2, enter: "wipe", enterDelay: 1.8 }),
        ...details(870, "Lora", "Lora", 2),
        img("lamp", "/templates/sticker-oil-lamp.svg", 485, 1240, 110, 132, { enter: "fade", enterDelay: 3, loop: "shimmer" }),
      ]),
      entrance: "doors",
    },
  },
  {
    // Navy and gold doors for a formal evening; your logo on top (replace the placeholder in the editor).
    key: "corporate-midnight-gala",
    name: "Midnight Gala",
    eventTypes: ["CORPORATE", "OTHER"],
    language: "en",
    style: "modern",
    design: {
      ...portrait("en", "navy", [
        shape("frame", "rect", 70, 70, 940, 1372, { stroke: "primary", strokeWidth: 2, enter: "zoom" }),
        img("logo", "/templates/logo-placeholder.svg", 390, 160, 300, 120, { enter: "fade", enterDelay: 0.4 }),
        shape("rule-top", "line", 440, 330, 200, 2, { stroke: "primary", strokeWidth: 2, enter: "wipe", enterDelay: 0.7 }),
        text("intro", "You are invited to", 380, 50, "Montserrat", 28, { uppercase: true, letterSpacing: 8, enter: "rise", enterDelay: 0.9 }),
        text("title", "{{eventTitle}}", 460, 250, "Playfair Display", 92, { bold: true, color: "primary", lineHeight: 1.1, enter: "blur", enterDelay: 1.2 }),
        text("invite", "An evening of celebration, recognition\nand good company", 740, 110, "Montserrat", 32, { enter: "rise", enterDelay: 1.6 }),
        shape("rule-bottom", "line", 440, 890, 200, 2, { stroke: "primary", strokeWidth: 2, enter: "wipe", enterDelay: 1.9 }),
        ...details(940, "Montserrat", "Montserrat", 2.1),
        sparkle("sparkle-1", 150, 150, 40, 1.4),
        sparkle("sparkle-2", 890, 1320, 40, 3),
      ]),
      effect: "sparkles",
      entrance: "doors",
    },
  },
  {
    // Sinhala: plum doors with a gold seal; a lotus over the couple's names, under sparkles.
    key: "wedding-ran-doratu-si",
    name: "රන් දොරටු",
    eventTypes: ["WEDDING"],
    language: "si",
    style: "traditional",
    design: {
      ...portrait("si", { primary: "#E8C27A", secondary: "#5B2A5E", text: "#FBF3E7", background: "#3A1640" }, [
        shape("panel", "rect", 70, 70, 940, 1372, { fill: "secondary", opacity: 0.45, radius: 36, enter: "zoom" }),
        ...frame(36),
        corner("corner-tl", 100, 100, 0),
        corner("corner-tr", 810, 100, 90),
        corner("corner-br", 810, 1242, 180),
        corner("corner-bl", 100, 1242, 270),
        img("lotus", "/templates/lotus.svg", 440, 180, 200, 120, { enter: "drop", enterDelay: 0.45, loop: "float" }),
        text("intro", "දෙපාර්ශ්වයේ දෙමාපියන්ගේ ආශිර්වාදය ඇතිව", 340, 70, "Noto Serif Sinhala", 34, { enter: "rise", enterDelay: 0.8 }),
        text("names", "{{hostNames}}", 430, 240, "Abhaya Libre", 104, { bold: true, color: "primary", lineHeight: 1.15, enter: "blur", enterDelay: 1.1 }),
        img("divider", "/templates/sticker-divider.svg", 340, 690, 400, 60, { enter: "wipe", enterDelay: 1.6 }),
        text("invite", "අපගේ විවාහ මංගල්‍යය සඳහා\nඔබට ගෞරවයෙන් ආරාධනා කරමු", 770, 140, "Noto Serif Sinhala", 34, { lineHeight: 1.5, enter: "rise", enterDelay: 1.8 }),
        ...details(945, "Abhaya Libre", "Noto Serif Sinhala", 2.1, "සුබ නැකත"),
        sparkle("sparkle-1", 250, 215, 46, 1.3),
        sparkle("sparkle-2", 790, 250, 34, 1.5),
      ]),
      effect: "sparkles",
      entrance: "doors",
    },
  },
  {
    // Entrance: a real 3D scene (three.js). A colonnade of golden arches under drifting lights; on the tap the
    // camera flies through it into the glow, and the card arrives. Falls back to the doors without WebGL.
    key: "wedding-starlit-gateway",
    name: "Starlit Gateway",
    eventTypes: ["WEDDING", "ENGAGEMENT", "HOMECOMING"],
    language: "en",
    style: "modern",
    design: {
      ...portrait("en", { primary: "#E6C36A", secondary: "#1D2B53", text: "#F7F2E6", background: "#0E1630" }, [
        ...frame(4),
        sparkle("star-1", 250, 170, 40, 0.5),
        sparkle("star-2", 517, 130, 46, 0.35),
        sparkle("star-3", 790, 170, 40, 0.65),
        text("intro", "Together with their families", 300, 50, "Montserrat", 26, { uppercase: true, letterSpacing: 7, enter: "rise", enterDelay: 0.8 }),
        text("names", "{{hostNames}}", 390, 280, "Great Vibes", 128, { color: "primary", lineHeight: 1.05, enter: "blur", enterDelay: 1.1 }),
        shape("rule", "line", 440, 700, 200, 2, { stroke: "primary", strokeWidth: 2, enter: "wipe", enterDelay: 1.6 }),
        text("invite", "invite you to celebrate their wedding\nunder the stars", 750, 120, "Cormorant Garamond", 40, { italic: true, enter: "rise", enterDelay: 1.8 }),
        ...details(930, "Playfair Display", "Cormorant Garamond", 2.1, "Auspicious time"),
      ]),
      effect: "sparkles",
      entrance: "gateway",
    },
  },
];
