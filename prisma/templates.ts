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
  {
    // Entrance: a brass oil lamp in the dark. The guest lights its three wicks, as is done to open a ceremony;
    // the last flame brings up the light and this card, still glowing.
    key: "wedding-light-the-lamp",
    name: "Light the Lamp",
    eventTypes: ["WEDDING", "ENGAGEMENT", "HOMECOMING", "ALMSGIVING"],
    language: "en",
    style: "traditional",
    design: {
      ...portrait("en", { primary: "#E2B659", secondary: "#5A3413", text: "#FBEFD5", background: "#1B0F07" }, [
        img("glow", "/templates/lamp-glow.svg", 40, -260, 1000, 1000, { enter: "fade", loop: "pulse" }),
        img("lamp", "/templates/brass-lamp.svg", 375, 70, 330, 462, { enter: "fade" }),
        text("intro", "As the lamp is lit, a new life begins", 560, 60, "Cormorant Garamond", 40, { italic: true, enter: "rise", enterDelay: 0.6 }),
        text("names", "{{hostNames}}", 625, 250, "Great Vibes", 120, { color: "primary", lineHeight: 1.05, enter: "blur", enterDelay: 0.9 }),
        shape("rule", "line", 440, 885, 200, 2, { stroke: "primary", strokeWidth: 2, enter: "wipe", enterDelay: 1.4 }),
        text("invite", "request the honour of your presence\nat their wedding", 915, 120, "Cormorant Garamond", 40, { enter: "rise", enterDelay: 1.6 }),
        ...details(1070, "Playfair Display", "Cormorant Garamond", 1.9, "Auspicious time"),
      ]),
      effect: "sparkles",
      entrance: "lamp",
    },
  },
  {
    // Entrance: a sheaf of betel leaves on a brass tray, the way an invitation is handed over in person.
    // A touch fans the leaves apart and lifts the card out.
    key: "wedding-betel-welcome",
    name: "Betel Leaf Welcome",
    eventTypes: ["WEDDING", "ENGAGEMENT", "HOMECOMING"],
    language: "en",
    style: "traditional",
    design: {
      ...portrait("en", { primary: "#2F6B3A", secondary: "#DCE8CC", text: "#27301F", background: "#F8F3E3" }, [
        shape("arch", "ellipse", 90, -520, 900, 900, { fill: "secondary", opacity: 0.7, enter: "fade" }),
        img("sheaf", "/templates/betel-sheaf.svg", 290, 55, 500, 300, { enter: "zoom", enterDelay: 0.2, loop: "sway" }),
        text("intro", "With a sheaf of betel, as our elders taught us", 425, 60, "Lora", 34, { italic: true, enter: "rise", enterDelay: 0.7 }),
        text("names", "{{hostNames}}", 495, 230, "Playfair Display", 92, { bold: true, color: "primary", lineHeight: 1.1, enter: "zoom", enterDelay: 1 }),
        shape("rule", "line", 440, 740, 200, 3, { stroke: "#C9A23C", strokeWidth: 3, enter: "wipe", enterDelay: 1.4 }),
        text("invite", "invite you, with love and respect,\nto share in their wedding day", 770, 120, "Lora", 36, { enter: "rise", enterDelay: 1.6 }),
        ...details(925, "Playfair Display", "Lora", 1.9, "Auspicious time"),
        img("sheaf-foot", "/templates/betel-sheaf.svg", 440, 1330, 200, 120, { rotation: 180, opacity: 0.85, enter: "fade", enterDelay: 2.8 }),
      ]),
      entrance: "betel",
    },
  },
  {
    // Entrance: an airmail envelope with stamps and a Colombo postmark, addressed to the household by hand.
    // The guest tears the strip and the letter slides out. The card is that letter, written on ruled paper.
    key: "wedding-airmail-letter",
    name: "Airmail from Home",
    eventTypes: ["WEDDING", "ENGAGEMENT", "HOMECOMING", "BIRTHDAY"],
    language: "en",
    style: "playful",
    design: {
      ...portrait("en", { primary: "#C2332D", secondary: "#27477A", text: "#1F2A44", background: "#FBF6E9" }, [
        img("stamps", "/templates/airmail-stamps.svg", 630, 80, 360, 164, { enter: "drop", enterDelay: 0.3 }),
        shape("label", "rect", 90, 104, 300, 92, { fill: "secondary", radius: 6, enter: "slideRight", enterDelay: 0.2 }),
        text("label-en", "BY AIR MAIL", 116, 36, "Montserrat", 24, { x: 90, width: 300, bold: true, color: "#FFFFFF", letterSpacing: 5, enter: "slideRight", enterDelay: 0.2 }),
        text("label-fr", "PAR AVION", 152, 32, "Montserrat", 20, { x: 90, width: 300, italic: true, color: "#FFFFFF", letterSpacing: 5, enter: "slideRight", enterDelay: 0.2 }),
        text("dear", "Dear family and friends,", 310, 80, "Dancing Script", 56, { x: 120, width: 840, align: "left", color: "secondary", enter: "wipe", enterDelay: 0.7 }),
        text("news", "We are getting married, and it would not\nbe the same without you.", 400, 130, "Dancing Script", 44, { x: 120, width: 840, align: "left", lineHeight: 1.35, enter: "wipe", enterDelay: 1.1 }),
        text("names", "{{hostNames}}", 545, 150, "Great Vibes", 112, { color: "primary", lineHeight: 1.05, enter: "blur", enterDelay: 1.6 }),
        // One block, so the lines keep to the paper's rules (90px apart) even when an address wraps.
        text("details", "{{date}}\n{{time}}\n{{venue}}\n{{address}}", 700, 450, "Dancing Script", 46, { x: 130, width: 820, align: "left", bold: true, lineHeight: 1.957, enter: "rise", enterDelay: 2 }),
        text("love", "With all our love", 1240, 90, "Dancing Script", 46, { x: 130, width: 820, align: "right", color: "secondary", lineHeight: 1.957, enter: "rise", enterDelay: 2.6 }),
        img("heart", "/templates/sticker-heart.svg", 500, 1350, 80, 80, { enter: "pop", enterDelay: 3, loop: "pulse" }),
      ]),
      background: { type: "image", src: "/templates/airmail-paper.svg", color: "background" },
      entrance: "airmail",
    },
  },
  {
    // No entrance: the card is the show. A newspaper front page whose headline is the couple, with the
    // details as its columns. Every line is ordinary editable text.
    key: "wedding-times-front-page",
    name: "The Wedding Times",
    eventTypes: ["WEDDING", "ENGAGEMENT", "HOMECOMING"],
    language: "en",
    style: "playful",
    design: {
      ...portrait("en", { primary: "#1C1A17", secondary: "#D9D2C0", text: "#1C1A17", background: "#F4EFE2" }, [
        text("vol", "VOL. I · NO. 1", 62, 30, "Montserrat", 19, { x: 60, width: 960, align: "left", letterSpacing: 3, enter: "fade" }),
        text("edition", "SPECIAL WEDDING EDITION", 62, 30, "Montserrat", 19, { x: 60, width: 960, bold: true, letterSpacing: 3, enter: "fade" }),
        text("price", "PRICELESS", 62, 30, "Montserrat", 19, { x: 60, width: 960, align: "right", letterSpacing: 3, enter: "fade" }),
        shape("rule-1", "line", 60, 100, 960, 2, { stroke: "primary", enter: "wipe" }),
        text("masthead", "The Wedding Times", 108, 140, "Playfair Display", 96, { x: 40, width: 1000, bold: true, enter: "drop", enterDelay: 0.2 }),
        shape("rule-2", "line", 60, 258, 960, 7, { stroke: "primary", enter: "wipe", enterDelay: 0.5 }),
        shape("rule-3", "line", 60, 272, 960, 2, { stroke: "primary", enter: "wipe", enterDelay: 0.55 }),
        text("dateline", "{{date}}", 285, 34, "Montserrat", 21, { x: 60, width: 600, align: "left", uppercase: true, letterSpacing: 2, enter: "fade", enterDelay: 0.7 }),
        text("city", "LATE CITY EDITION", 285, 34, "Montserrat", 21, { x: 560, width: 460, align: "right", letterSpacing: 2, enter: "fade", enterDelay: 0.7 }),
        shape("rule-4", "line", 60, 328, 960, 2, { stroke: "primary", enter: "wipe", enterDelay: 0.75 }),
        text("kicker", "EXTRA! EXTRA!", 350, 40, "Montserrat", 26, { bold: true, letterSpacing: 10, enter: "pop", enterDelay: 0.9 }),
        text("headline", "{{hostNames}}", 395, 220, "Playfair Display", 100, { x: 60, width: 960, bold: true, uppercase: true, lineHeight: 1.02, enter: "zoom", enterDelay: 1.1 }),
        text("deck", "are getting married, and you are invited", 622, 60, "Playfair Display", 42, { x: 60, width: 960, italic: true, enter: "rise", enterDelay: 1.5 }),
        shape("rule-5", "line", 60, 700, 960, 2, { stroke: "primary", enter: "wipe", enterDelay: 1.7 }),
        shape("col-rule-1", "line", 365, 722, 2, 528, { stroke: "primary", opacity: 0.6, enter: "fade", enterDelay: 1.8 }),
        shape("col-rule-2", "line", 715, 722, 2, 528, { stroke: "primary", opacity: 0.6, enter: "fade", enterDelay: 1.8 }),
        // left column
        text("story-head", "FAMILIES OVERJOYED", 726, 32, "Montserrat", 21, { x: 60, width: 290, align: "left", bold: true, letterSpacing: 2, enter: "rise", enterDelay: 1.9 }),
        text("story", "COLOMBO. Friends and relations from near and far are summoned to witness what both families call the happiest day in living memory. Dancing shoes are advised.", 766, 290, "Lora", 24, { x: 60, width: 290, align: "left", lineHeight: 1.38, enter: "rise", enterDelay: 2 }),
        shape("story-rule", "line", 60, 1072, 290, 2, { stroke: "primary", opacity: 0.6, enter: "fade", enterDelay: 2.1 }),
        text("weather-head", "WEATHER", 1088, 32, "Montserrat", 21, { x: 60, width: 290, align: "left", bold: true, letterSpacing: 2, enter: "rise", enterDelay: 2.1 }),
        text("weather", "Bright and fair, with a strong chance of happy tears by evening.", 1126, 120, "Lora", 24, { x: 60, width: 290, align: "left", italic: true, lineHeight: 1.38, enter: "rise", enterDelay: 2.2 }),
        // middle column
        img("engraving", "/templates/news-engraving.svg", 385, 726, 310, 238, { enter: "blur", enterDelay: 1.9 }),
        text("caption", "The rings, as imagined by our artist.", 972, 60, "Lora", 20, { x: 385, width: 310, italic: true, enter: "fade", enterDelay: 2.1 }),
        shape("box", "rect", 385, 1050, 310, 200, { stroke: "primary", strokeWidth: 2, enter: "zoom", enterDelay: 2.2 }),
        text("box-head", "DINNER, MUSIC & DANCING TO FOLLOW", 1072, 110, "Playfair Display", 27, { x: 400, width: 280, bold: true, lineHeight: 1.2, enter: "rise", enterDelay: 2.3 }),
        text("box-note", "Kindly reply on this page", 1192, 40, "Lora", 22, { x: 400, width: 280, italic: true, enter: "rise", enterDelay: 2.4 }),
        // right column: the facts
        text("when-head", "WHEN & WHERE", 726, 32, "Montserrat", 21, { x: 730, width: 290, align: "left", bold: true, letterSpacing: 2, enter: "rise", enterDelay: 1.9 }),
        text("date", "{{date}}", 766, 90, "Playfair Display", 32, { x: 730, width: 290, align: "left", bold: true, lineHeight: 1.2, enter: "rise", enterDelay: 2 }),
        text("time", "{{time}}", 860, 44, "Lora", 28, { x: 730, width: 290, align: "left", enter: "rise", enterDelay: 2.1 }),
        text("nekath", "Auspicious time {{nekath}}", 908, 76, "Lora", 23, { x: 730, width: 290, align: "left", italic: true, enter: "rise", enterDelay: 2.2 }),
        shape("when-rule", "line", 730, 996, 290, 2, { stroke: "primary", opacity: 0.6, enter: "fade", enterDelay: 2.3 }),
        text("venue", "{{venue}}", 1012, 90, "Playfair Display", 30, { x: 730, width: 290, align: "left", bold: true, lineHeight: 1.2, enter: "rise", enterDelay: 2.3 }),
        text("address", "{{address}}", 1106, 140, "Lora", 24, { x: 730, width: 290, align: "left", lineHeight: 1.38, enter: "rise", enterDelay: 2.4 }),
        shape("rule-6", "line", 60, 1270, 960, 2, { stroke: "primary", enter: "wipe", enterDelay: 2.5 }),
        shape("banner", "rect", 60, 1292, 960, 104, { fill: "primary", enter: "wipe", enterDelay: 2.6 }),
        text("banner-text", "YOU ARE CORDIALLY INVITED", 1316, 60, "Playfair Display", 44, { x: 60, width: 960, bold: true, color: "background", letterSpacing: 4, enter: "fade", enterDelay: 2.9 }),
        text("footer", "PRINTED WITH LOVE · ALL THE NEWS THAT IS FIT TO CELEBRATE", 1420, 30, "Montserrat", 17, { x: 60, width: 960, letterSpacing: 3, enter: "fade", enterDelay: 3 }),
      ]),
      entrance: "none",
    },
  },
];
