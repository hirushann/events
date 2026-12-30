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

const ENGLISH: StarterTemplate[] = [
  {
    // Entrance: a brass oil lamp in the dark. The guest lights its three wicks, as is done to open a ceremony;
    // the last flame brings up the light and this card, still glowing.
    key: "wedding-light-the-lamp",
    name: "Light the Lamp",
    eventTypes: ["WEDDING", "ENGAGEMENT", "HOMECOMING"],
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
    eventTypes: ["WEDDING", "ENGAGEMENT", "HOMECOMING"],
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
  // ─── Beyond weddings ───
  // Wedding-worded cards are offered only to weddings and their functions; each other occasion has its own.
  {
    // Entrance: the lamp, lit wick by wick as at the start of a pirith. A calm white-and-saffron card follows:
    // a white lotus, the name of the one remembered, and three clay lamps above the blessing.
    key: "almsgiving-white-lotus",
    name: "White Lotus",
    eventTypes: ["ALMSGIVING"],
    language: "en",
    style: "traditional",
    design: {
      ...portrait("en", { primary: "#B9651E", secondary: "#F7E7D0", text: "#3B342C", background: "#FFFDF8" }, [
        shape("frame", "rect", 60, 60, 960, 1392, { stroke: "primary", strokeWidth: 2, opacity: 0.55, enter: "fade" }),
        shape("frame-inner", "rect", 76, 76, 928, 1360, { stroke: "primary", strokeWidth: 1, opacity: 0.35, enter: "fade", enterDelay: 0.1 }),
        shape("halo", "ellipse", 330, 70, 420, 420, { fill: "secondary", opacity: 0.9, enter: "fade", enterDelay: 0.2 }),
        img("lotus", "/templates/white-lotus.svg", 290, 110, 500, 325, { enter: "rise", enterDelay: 0.4 }),
        text("intro", "In loving memory of", 470, 60, "Cormorant Garamond", 46, { italic: true, enter: "fade", enterDelay: 0.9 }),
        text("names", "{{hostNames}}", 535, 190, "Cormorant Garamond", 100, { bold: true, color: "primary", lineHeight: 1.05, enter: "blur", enterDelay: 1.2 }),
        shape("rule", "line", 440, 750, 200, 2, { stroke: "primary", strokeWidth: 2, enter: "wipe", enterDelay: 1.6 }),
        text("invite", "The family invites you to join them\nfor pirith and the almsgiving that follows", 780, 110, "Lora", 34, { lineHeight: 1.4, enter: "rise", enterDelay: 1.8 }),
        ...details(930, "Cormorant Garamond", "Lora", 2.1),
        img("lamps", "/templates/clay-lamps.svg", 352, 1262, 375, 100, { enter: "fade", enterDelay: 2.9, loop: "shimmer" }),
        text("blessing", "May they attain the supreme bliss of Nibbana", 1380, 50, "Lora", 30, { italic: true, color: "primary", enter: "fade", enterDelay: 3.2 }),
      ]),
      entrance: "lamp",
    },
  },
  {
    // No entrance: the party starts on the card. Bunting drops in, balloons float up either side, confetti falls,
    // and the cake arrives last.
    key: "birthday-balloons",
    name: "Balloons & Bunting",
    eventTypes: ["BIRTHDAY"],
    language: "en",
    style: "playful",
    design: {
      ...portrait("en", { primary: "#E4572E", secondary: "#FFE3B3", text: "#3D2C2E", background: "#FFF6EC" }, [
        shape("sun", "ellipse", 190, 250, 700, 700, { fill: "secondary", opacity: 0.55, enter: "zoom" }),
        img("bunting", "/templates/bunting.svg", 0, 0, 1080, 200, { enter: "drop", enterDelay: 0.1 }),
        img("balloons-left", "/templates/balloons.svg", 20, 250, 220, 337, { enter: "rise", enterDelay: 0.5, loop: "float" }),
        img("balloons-right", "/templates/balloons.svg", 850, 320, 190, 291, { enter: "rise", enterDelay: 0.7, loop: "float" }),
        text("kicker", "LET'S CELEBRATE", 250, 50, "Montserrat", 28, { x: 240, width: 600, bold: true, letterSpacing: 8, enter: "pop", enterDelay: 0.6 }),
        text("names", "{{hostNames}}", 305, 210, "Dancing Script", 130, { x: 240, width: 600, bold: true, color: "primary", lineHeight: 1.05, enter: "zoom", enterDelay: 0.9 }),
        text("headline", "BIRTHDAY PARTY", 525, 100, "Poppins", 76, { x: 140, width: 800, bold: true, letterSpacing: 4, enter: "drop", enterDelay: 1.2 }),
        sparkle("spark-1", 262, 248, 40, 0.8),
        sparkle("spark-2", 778, 248, 40, 0.9),
        text("invite", "Cake, candles, games and all your\nfavourite people. You're invited!", 650, 120, "Poppins", 34, { lineHeight: 1.4, enter: "rise", enterDelay: 1.5 }),
        ...details(800, "Poppins", "Poppins", 1.8),
        img("cake", "/templates/birthday-cake.svg", 400, 1140, 280, 262, { enter: "pop", enterDelay: 2.4 }),
        text("footer", "Come hungry, leave happy!", 1420, 60, "Dancing Script", 42, { bold: true, color: "primary", enter: "rise", enterDelay: 2.8 }),
      ]),
      effect: "confetti",
      entrance: "none",
    },
  },
  {
    // Entrance: the royal doors, here in deep green and brass, swing open onto the light. The card is a formal
    // black-tie invitation under an Art Deco fan; the event or company name is the headline.
    key: "corporate-gala-evening",
    name: "Gala Evening",
    eventTypes: ["CORPORATE", "OTHER"],
    language: "en",
    style: "classic",
    design: {
      ...portrait("en", { primary: "#C8A96A", secondary: "#1E3A32", text: "#F3EFE6", background: "#121417" }, [
        ...frame(0),
        img("fan", "/templates/deco-fan.svg", 340, 130, 400, 220, { enter: "rise", enterDelay: 0.3 }),
        text("intro", "YOU ARE CORDIALLY INVITED TO", 400, 44, "Montserrat", 24, { letterSpacing: 8, enter: "fade", enterDelay: 0.8 }),
        text("names", "{{hostNames}}", 460, 260, "Playfair Display", 88, { x: 120, width: 840, bold: true, uppercase: true, letterSpacing: 3, color: "primary", lineHeight: 1.1, enter: "blur", enterDelay: 1.1 }),
        shape("rule", "line", 440, 750, 200, 2, { stroke: "primary", strokeWidth: 2, enter: "wipe", enterDelay: 1.5 }),
        text("invite", "an evening of celebration, conversation\nand fine dining", 780, 120, "Cormorant Garamond", 42, { italic: true, enter: "rise", enterDelay: 1.7 }),
        ...details(950, "Playfair Display", "Montserrat", 2),
        shape("rule-foot", "line", 440, 1290, 200, 1, { stroke: "primary", strokeWidth: 1, opacity: 0.6, enter: "wipe", enterDelay: 2.7 }),
        text("dress", "Formal attire · Kindly reply on this page", 1315, 44, "Montserrat", 22, { uppercase: true, letterSpacing: 4, enter: "fade", enterDelay: 2.9 }),
      ]),
      entrance: "doors",
    },
  },
];

// ─── Sinhala and Tamil versions ───
// Every template above also comes in Sinhala and Tamil: the same card with its wording translated and set in
// fonts of that script. DRAFT WORDING: written without a native speaker's review; have one read it before launch.
type Translated = Exclude<StarterTemplate["language"], "en">;

// Wording by element id. An element that is not listed keeps its text (placeholders, "BY AIR MAIL").
const COPY: Record<Translated, Record<string, Record<string, string>>> = {
  si: {
    "wedding-light-the-lamp": {
      intro: "පහන දල්වන මොහොතේ නව දිවියක් ඇරඹේ",
      invite: "සිය විවාහ මංගල්‍යයට\nඔබගේ ගෞරවනීය පැමිණීම අපේක්ෂා කරති",
    },
    "wedding-betel-welcome": {
      intro: "වැඩිහිටියන් කියා දුන් ලෙස, බුලත් හුරුල්ලක් පිළිගන්වමින්",
      invite: "සිය විවාහ මංගල දිනයට එක්වන ලෙස\nආදරයෙන් හා ගෞරවයෙන් ඔබට ආරාධනා කරති",
    },
    "wedding-airmail-letter": {
      dear: "ආදරණීය නෑදෑ හිතමිතුරනි,",
      news: "අපි විවාහ වෙනවා. ඔබ නැතිව\nඒ දවස සම්පූර්ණ වන්නේ නැහැ.",
      love: "අපගේ ආදරය සමඟ",
    },
    "wedding-times-front-page": {
      vol: "වෙළුම 1 · අංක 1",
      edition: "විශේෂ මංගල කලාපය",
      price: "මිල කළ නොහැක",
      masthead: "මංගල පුවත්",
      city: "නගර කලාපය",
      kicker: "විශේෂ පුවතක්!",
      deck: "විවාහ වෙති. ඔබටත් ආරාධනා!",
      "story-head": "දෙපවුලම සතුටින්",
      story: "කොළඹ. දෙපවුලම තම ජීවිතයේ සතුටුම දවස ලෙස හඳුන්වන මේ මංගල්‍යය දැක බලා ගැනීමට දුර ළඟ සිටින නෑදෑ හිතමිතුරන් සැමට ආරාධනා කෙරේ. නටන්නත් සූදානමින් එන්න.",
      "weather-head": "කාලගුණය",
      weather: "පැහැදිලි, සුන්දර දවසක්. සවස් වන විට සතුටු කඳුළු වැටීමේ ඉඩකඩ වැඩියි.",
      caption: "අපේ චිත්‍ර ශිල්පියා දුටු මුදු යුවළ.",
      "box-head": "රාත්‍රී භෝජනය, සංගීතය සහ නැටුම්",
      "box-note": "කරුණාකර මෙම පිටුවෙන් පිළිතුරු දෙන්න",
      "when-head": "කවදාද, කොහේද",
      "banner-text": "ඔබට සාදරයෙන් ආරාධනා කරමු",
      footer: "ආදරයෙන් මුද්‍රිතයි · සැමරිය යුතු සියලු පුවත්",
    },
    "wedding-starlit-gateway": {
      intro: "දෙපාර්ශ්වයේ පවුල් සමඟ එක්ව",
      invite: "තරු එළිය යට සිය විවාහ මංගල්‍යය\nසැමරීමට ඔබට ආරාධනා කරති",
    },
    "almsgiving-white-lotus": {
      intro: "අප අතරින් වෙන්ව ගිය",
      invite: "පිරිත් සජ්ඣායනයට සහ දාන පින්කමට\nපවුලේ සැම ඔබට ගෞරවයෙන් ආරාධනා කරති",
      blessing: "නිවන් සුව ලැබේවා!",
    },
    "birthday-balloons": {
      kicker: "එන්න, සමරමු!",
      headline: "උපන්දින සාදය",
      invite: "කේක්, ඉටිපන්දම්, සෙල්ලම් සහ ආදරණීය\nසැමත් එක්ක. ඔබටත් ආරාධනා!",
      footer: "බඩගින්නේ එන්න, සතුටින් යන්න!",
    },
    "corporate-gala-evening": {
      intro: "ඔබට සාදරයෙන් ආරාධනා කරමු",
      invite: "සැමරුම්, සුහද කතාබහ සහ රාත්‍රී භෝජන\nසංග්‍රහයක් සමඟ ගතවන සන්ධ්‍යාවකට",
      dress: "විධිමත් ඇඳුම් · කරුණාකර මෙම පිටුවෙන් පිළිතුරු දෙන්න",
    },
  },
  ta: {
    "wedding-light-the-lamp": {
      intro: "விளக்கு ஏற்றப்படும் வேளையில் ஒரு புதிய வாழ்வு தொடங்குகிறது",
      invite: "தமது திருமண விழாவிற்கு\nஉங்கள் வருகையை அன்புடன் எதிர்பார்க்கின்றனர்",
    },
    "wedding-betel-welcome": {
      intro: "பெரியோர் கற்றுத்தந்தபடி, வெற்றிலை வைத்து",
      invite: "தமது திருமண நாளில் பங்கேற்க\nஅன்புடனும் மரியாதையுடனும் உங்களை அழைக்கின்றனர்",
    },
    "wedding-airmail-letter": {
      dear: "அன்புள்ள உறவினர்களே, நண்பர்களே,",
      news: "நாங்கள் திருமணம் செய்துகொள்கிறோம்.\nநீங்கள் இல்லாமல் அந்த நாள் நிறைவடையாது.",
      love: "எங்கள் அன்புடன்",
    },
    "wedding-times-front-page": {
      vol: "தொகுதி 1 · இதழ் 1",
      edition: "சிறப்புத் திருமணப் பதிப்பு",
      price: "விலைமதிப்பற்றது",
      masthead: "திருமண நாளிதழ்",
      city: "நகரப் பதிப்பு",
      kicker: "சிறப்புச் செய்தி!",
      deck: "திருமணம் செய்துகொள்கின்றனர். உங்களுக்கும் அழைப்பு!",
      "story-head": "இரு குடும்பங்களும் மகிழ்ச்சியில்",
      story: "கொழும்பு. இரு குடும்பங்களும் தம் வாழ்வின் மிக மகிழ்ச்சியான நாள் என்று கூறும் இந்த விழாவைக் காண, அருகிலும் தொலைவிலும் உள்ள உறவினர்களும் நண்பர்களும் அழைக்கப்படுகின்றனர். நடனமாடத் தயாராக வாருங்கள்.",
      "weather-head": "வானிலை",
      weather: "தெளிவான, இனிய நாள். மாலையில் ஆனந்தக் கண்ணீர் பெருக அதிக வாய்ப்பு.",
      caption: "எங்கள் ஓவியரின் கற்பனையில் மோதிரங்கள்.",
      "box-head": "இரவு விருந்து, இசை, நடனம்",
      "box-note": "இந்தப் பக்கத்திலேயே பதிலளிக்கவும்",
      "when-head": "எப்போது, எங்கே",
      "banner-text": "உங்களை அன்புடன் அழைக்கிறோம்",
      footer: "அன்புடன் அச்சிடப்பட்டது · கொண்டாடத் தகுந்த செய்திகள் அனைத்தும்",
    },
    "wedding-starlit-gateway": {
      intro: "இரு குடும்பத்தினருடன் இணைந்து",
      invite: "நட்சத்திரங்களின் கீழ் தமது திருமணத்தைக்\nகொண்டாட உங்களை அழைக்கின்றனர்",
    },
    "almsgiving-white-lotus": {
      intro: "என்றும் நினைவில்",
      invite: "பிரித் ஓதுதலுக்கும் தானத்துக்கும்\nகுடும்பத்தினர் உங்களை அன்புடன் அழைக்கின்றனர்",
      blessing: "அவர் நிர்வாண சுகம் பெறுவாராக",
    },
    "birthday-balloons": {
      kicker: "வாருங்கள், கொண்டாடுவோம்!",
      headline: "பிறந்தநாள் விழா",
      invite: "கேக், மெழுகுவர்த்தி, விளையாட்டு,\nபிடித்த அனைவரும். நீங்களும் வாருங்கள்!",
      footer: "பசியோடு வாருங்கள், மகிழ்ச்சியோடு செல்லுங்கள்!",
    },
    "corporate-gala-evening": {
      intro: "உங்களை அன்புடன் அழைக்கிறோம்",
      invite: "கொண்டாட்டம், உரையாடல், இரவு விருந்து\nநிறைந்த ஒரு மாலைப் பொழுதுக்கு",
      dress: "முறையான உடை · இந்தப் பக்கத்திலேயே பதிலளிக்கவும்",
    },
  },
};
const NEKATH: Record<Translated, string> = { si: "සුබ නැකත", ta: "சுப நேரம்" };

// Each Latin font's stand-in, and how much smaller it is set: these scripts run wider and taller than Latin,
// and a display script face (Great Vibes) is drawn much smaller than a text face at the same size.
const FONT: Record<Translated, Record<string, [font: string, scale: number]>> = {
  si: {
    "Playfair Display": ["Abhaya Libre", 0.85],
    "Cormorant Garamond": ["Noto Serif Sinhala", 0.8],
    Lora: ["Noto Serif Sinhala", 0.8],
    "Great Vibes": ["Abhaya Libre", 0.78],
    "Dancing Script": ["Yaldevi", 0.78],
    Montserrat: ["Noto Sans Sinhala", 0.85],
    Poppins: ["Noto Sans Sinhala", 0.85],
  },
  ta: {
    "Playfair Display": ["Noto Serif Tamil", 0.74],
    "Cormorant Garamond": ["Noto Serif Tamil", 0.68],
    Lora: ["Noto Serif Tamil", 0.74],
    "Great Vibes": ["Noto Serif Tamil", 0.6],
    "Dancing Script": ["Catamaran", 0.8],
    Montserrat: ["Noto Sans Tamil", 0.78],
    Poppins: ["Noto Sans Tamil", 0.78],
  },
};

function translate(template: StarterTemplate, language: Translated): StarterTemplate {
  const copy = COPY[language][template.key] ?? {};
  const elements = template.design.elements.map((el): El => {
    if (el.type !== "text") return el;
    const wording = el.id === "nekath" ? el.text.replace("Auspicious time", NEKATH[language]) : copy[el.id];
    // Latin-only lines with nothing to fill in stay as designed.
    if (wording === undefined && !el.text.includes("{{")) return el;
    const [font, scale] = FONT[language][el.font] ?? [el.font, 1];
    const size = Math.round(el.size * scale);
    return {
      ...el,
      text: wording ?? el.text,
      font: font as typeof el.font,
      size,
      // The lines stay as far apart as designed (the airmail letter sits on ruled paper), so vowel signs have room.
      lineHeight: Math.min(3, Math.round(((el.lineHeight ?? 1.25) * el.size * 1000) / size) / 1000),
      // Letter-spacing and capitals pull Sinhala and Tamil vowel signs away from their consonants.
      letterSpacing: 0,
      uppercase: false,
      // A script face has no bold; its stand-in carries the names in bold instead.
      bold: el.bold || el.font === "Great Vibes",
    };
  });
  return { ...template, key: `${template.key}-${language}`, language, design: { ...template.design, language, elements } };
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  ...ENGLISH,
  ...ENGLISH.map((t) => translate(t, "si")),
  ...ENGLISH.map((t) => translate(t, "ta")),
];
