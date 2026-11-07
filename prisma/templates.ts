// Starter invitation templates, upserted by prisma/seed.ts. Validated by src/lib/design/templates.test.ts.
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

// Left-aligned column on the right of the landscape corporate card.
const right = { x: 680, width: 740, color: "secondary", align: "left" };

const MANGALYAYA = "මංගල්‍යය"; // ZWJ keeps the yansaya (්‍ය) conjunct

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    key: "wedding-classic-ivory",
    name: "Classic Ivory",
    eventTypes: ["WEDDING", "HOMECOMING"],
    language: "en",
    style: "classic",
    design: portrait("en", "ivoryGold", [
      shape("frame", "rect", 40, 40, 1000, 1432, { stroke: "primary", strokeWidth: 3 }),
      shape("frame-inner", "rect", 62, 62, 956, 1388, { stroke: "secondary", strokeWidth: 1 }),
      img("ornament-top", "/templates/leaves.svg", 390, 110, 300, 150),
      text("intro", "Together with their families", 290, 60, "Cormorant Garamond", 40, { italic: true }),
      text("names", "{{hostNames}}", 370, 260, "Great Vibes", 120, { color: "primary", lineHeight: 1.05 }),
      text("invite", "request the pleasure of your company\nat the celebration of their marriage", 650, 120, "Cormorant Garamond", 38),
      shape("divider", "line", 440, 800, 200, 2, { stroke: "primary" }),
      text("date", "{{date}}", 830, 60, "Playfair Display", 42, { bold: true }),
      text("time", "{{time}}", 895, 50, "Cormorant Garamond", 38),
      text("nekath", "Auspicious time {{nekath}}", 950, 50, "Cormorant Garamond", 32, { italic: true, color: "primary" }),
      text("venue", "{{venue}}", 1050, 60, "Playfair Display", 40),
      text("address", "{{address}}", 1115, 100, "Cormorant Garamond", 32),
      img("ornament-bottom", "/templates/leaves.svg", 390, 1260, 300, 150, { rotation: 180 }),
    ]),
  },
  {
    key: "wedding-modern-navy",
    name: "Midnight Modern",
    eventTypes: ["WEDDING"],
    language: "en",
    style: "modern",
    design: portrait("en", "navy", [
      shape("panel", "rect", 80, 80, 920, 1352, { stroke: "primary", strokeWidth: 2, radius: 24 }),
      text("label", "The wedding of", 200, 60, "Montserrat", 32, { uppercase: true, letterSpacing: 12, color: "primary" }),
      text("names", "{{hostNames}}", 300, 360, "Playfair Display", 104, { lineHeight: 1.1 }),
      shape("ring", "ellipse", 500, 700, 80, 80, { stroke: "primary", strokeWidth: 3 }),
      text("date", "{{date}}", 830, 60, "Montserrat", 38, { bold: true }),
      text("time", "{{time}}", 895, 50, "Montserrat", 34),
      text("nekath", "Nekath {{nekath}}", 950, 50, "Montserrat", 28, { color: "primary" }),
      text("venue", "{{venue}}", 1070, 60, "Playfair Display", 42),
      text("address", "{{address}}", 1135, 100, "Montserrat", 28),
      img("ornament", "/templates/leaves.svg", 440, 1290, 200, 100, { opacity: 0.8 }),
    ]),
  },
  {
    key: "wedding-floral-blush",
    name: "Blush Garden",
    eventTypes: ["WEDDING", "ENGAGEMENT"],
    language: "en",
    style: "floral",
    design: portrait("en", "blush", [
      img("leaves-top", "/templates/leaves.svg", -40, 20, 520, 260, { rotation: 160 }),
      img("leaves-bottom", "/templates/leaves.svg", 600, 1240, 520, 260, { rotation: -20 }),
      shape("circle", "ellipse", 190, 300, 700, 700, { fill: "secondary" }),
      text("intro", "You're invited to the wedding of", 420, 60, "Lora", 36, { italic: true }),
      text("names", "{{hostNames}}", 500, 280, "Dancing Script", 112, { color: "primary", bold: true, lineHeight: 1.05 }),
      text("date", "{{date}}", 1060, 60, "Lora", 40, { bold: true }),
      text("time", "{{time}}", 1125, 50, "Lora", 34),
      text("venue", "{{venue}}", 1190, 60, "Lora", 38),
      text("address", "{{address}}", 1255, 90, "Lora", 30),
    ]),
  },
  {
    key: "wedding-si-traditional",
    name: "මගුල් රන් (Traditional Maroon)",
    eventTypes: ["WEDDING", "HOMECOMING"],
    language: "si",
    style: "traditional",
    design: portrait("si", "maroonGold", [
      shape("frame", "rect", 50, 50, 980, 1412, { stroke: "primary", strokeWidth: 6, radius: 8 }),
      shape("frame-inner", "rect", 80, 80, 920, 1352, { stroke: "primary", strokeWidth: 2, radius: 4 }),
      img("lotus", "/templates/lotus.svg", 390, 130, 300, 180),
      text("title", `සුබ විවාහ ${MANGALYAYA}`, 340, 90, "Abhaya Libre", 72, { bold: true, color: "primary" }),
      text("names", "{{hostNames}}", 460, 240, "Abhaya Libre", 96, { lineHeight: 1.15 }),
      text("invite", `අපගේ විවාහ ${MANGALYAYA}ට\nඔබට සාදරයෙන් ආරාධනා කරමු`, 730, 140, "Noto Serif Sinhala", 40, { lineHeight: 1.5 }),
      shape("divider", "line", 390, 900, 300, 3, { stroke: "primary" }),
      text("date", "{{date}}", 940, 60, "Noto Serif Sinhala", 40, { bold: true }),
      text("time", "{{time}}", 1005, 50, "Noto Serif Sinhala", 36),
      text("nekath", "සුබ නැකත: {{nekath}}", 1065, 55, "Noto Serif Sinhala", 36, { color: "primary" }),
      text("venue", "{{venue}}", 1150, 60, "Noto Serif Sinhala", 40),
      text("address", "{{address}}", 1220, 110, "Noto Serif Sinhala", 30),
    ]),
  },
  {
    key: "wedding-ta-traditional",
    name: "மங்கள பச்சை (Traditional Emerald)",
    eventTypes: ["WEDDING"],
    language: "ta",
    style: "traditional",
    design: portrait("ta", "emerald", [
      shape("frame", "rect", 50, 50, 980, 1412, { stroke: "primary", strokeWidth: 6, radius: 8 }),
      img("lotus", "/templates/lotus.svg", 390, 120, 300, 180),
      text("title", "திருமண அழைப்பிதழ்", 330, 90, "Noto Serif Tamil", 64, { bold: true, color: "primary" }),
      text("names", "{{hostNames}}", 450, 240, "Noto Serif Tamil", 84, { lineHeight: 1.2 }),
      text("invite", "எங்கள் திருமண விழாவிற்கு\nஉங்களை அன்புடன் அழைக்கிறோம்", 720, 140, "Catamaran", 40, { lineHeight: 1.5 }),
      shape("divider", "line", 390, 890, 300, 3, { stroke: "primary" }),
      text("date", "நாள்: {{date}}", 930, 60, "Catamaran", 38, { bold: true }),
      text("time", "நேரம்: {{time}}", 995, 50, "Catamaran", 36),
      text("nekath", "சுப நேரம்: {{nekath}}", 1055, 55, "Catamaran", 36, { color: "primary" }),
      text("venue", "இடம்: {{venue}}", 1140, 60, "Catamaran", 38),
      text("address", "{{address}}", 1210, 110, "Catamaran", 30),
    ]),
  },
  {
    key: "engagement-minimal-mono",
    name: "Simply Engaged",
    eventTypes: ["ENGAGEMENT"],
    language: "en",
    style: "minimal",
    design: portrait("en", "mono", [
      text("label", "We're engaged", 260, 60, "Montserrat", 30, { uppercase: true, letterSpacing: 16 }),
      text("names", "{{hostNames}}", 360, 300, "Cormorant Garamond", 110, { lineHeight: 1.05 }),
      shape("divider", "line", 490, 720, 100, 2, { stroke: "primary" }),
      text("invite", "Join us to celebrate", 770, 60, "Cormorant Garamond", 40, { italic: true }),
      text("date", "{{date}}", 880, 60, "Montserrat", 34, { bold: true }),
      text("time", "{{time}}", 945, 50, "Montserrat", 30),
      text("venue", "{{venue}}", 1050, 60, "Montserrat", 34),
      text("address", "{{address}}", 1115, 100, "Montserrat", 26),
      img("ornament", "/templates/leaves.svg", 465, 1290, 150, 75, { opacity: 0.6 }),
    ]),
  },
  {
    key: "engagement-floral-sage",
    name: "Sage Promise",
    eventTypes: ["ENGAGEMENT", "WEDDING"],
    language: "en",
    style: "floral",
    design: portrait("en", "sage", [
      img("leaves-top", "/templates/leaves.svg", 240, 90, 600, 300),
      text("save", "Save the date", 400, 140, "Great Vibes", 110, { color: "primary" }),
      text("names", "{{hostNames}}", 560, 200, "Lora", 76, { bold: true }),
      text("invite", "are getting engaged", 770, 60, "Lora", 38, { italic: true }),
      text("date", "{{date}}", 900, 60, "Lora", 40, { bold: true }),
      text("time", "{{time}}", 965, 50, "Lora", 34),
      text("venue", "{{venue}}", 1060, 60, "Lora", 38),
      text("address", "{{address}}", 1125, 100, "Lora", 30),
      img("leaves-bottom", "/templates/leaves.svg", 340, 1280, 400, 200, { rotation: 180 }),
    ]),
  },
  {
    key: "birthday-playful-sunny",
    name: "Confetti Party",
    eventTypes: ["BIRTHDAY"],
    language: "en",
    style: "playful",
    design: {
      version: 1,
      width: 1080,
      height: 1080,
      language: "en",
      palette: PALETTES.sunny,
      background: { type: "color", color: "background" },
      elements: [
        img("confetti", "/templates/confetti.svg", 0, 0, 1080, 300),
        shape("balloon-1", "ellipse", 80, 700, 140, 180, { fill: "primary", opacity: 0.85 }),
        shape("balloon-2", "ellipse", 860, 680, 140, 180, { fill: "secondary", opacity: 0.85 }),
        text("label", "You're invited!", 250, 80, "Poppins", 44, { bold: true, color: "primary" }),
        text("title", "Birthday Party", 330, 130, "Dancing Script", 120, { bold: true }),
        text("names", "for {{hostNames}}", 470, 80, "Poppins", 56, { bold: true, color: "secondary" }),
        text("date", "{{date}}", 600, 60, "Poppins", 36, { bold: true, x: 240, width: 600 }),
        text("time", "{{time}}", 660, 50, "Poppins", 32, { x: 240, width: 600 }),
        text("venue", "{{venue}}", 740, 60, "Poppins", 34, { x: 240, width: 600 }),
        text("address", "{{address}}", 800, 100, "Poppins", 26, { x: 240, width: 600 }),
      ],
    },
  },
  {
    key: "birthday-modern-emerald",
    name: "Golden Evening",
    eventTypes: ["BIRTHDAY", "OTHER"],
    language: "en",
    style: "modern",
    design: portrait("en", "emerald", [
      shape("arch", "rect", 190, 140, 700, 900, { stroke: "primary", strokeWidth: 3, radius: 350 }),
      text("label", "Let's celebrate", 300, 120, "Great Vibes", 96, { color: "primary" }),
      text("names", "{{hostNames}}", 440, 240, "Playfair Display", 90, { lineHeight: 1.1, x: 230, width: 620 }),
      text("subtitle", "Birthday dinner", 720, 60, "Montserrat", 32, { uppercase: true, letterSpacing: 10, color: "primary" }),
      text("date", "{{date}}", 1100, 60, "Montserrat", 38, { bold: true }),
      text("time", "{{time}}", 1165, 50, "Montserrat", 34),
      text("venue", "{{venue}}", 1250, 60, "Playfair Display", 40),
      text("address", "{{address}}", 1315, 100, "Montserrat", 28),
      img("ornament", "/templates/leaves.svg", 440, 860, 200, 100),
    ]),
  },
  {
    key: "birthday-si-playful",
    name: "උපන්දින සාදය (Birthday Confetti)",
    eventTypes: ["BIRTHDAY"],
    language: "si",
    style: "playful",
    design: portrait("si", "sunny", [
      img("confetti-top", "/templates/confetti.svg", 0, 0, 1080, 300),
      img("confetti-bottom", "/templates/confetti.svg", 0, 1212, 1080, 300, { rotation: 180 }),
      text("title", "උපන්දින සාදය", 320, 130, "Yaldevi", 104, { bold: true, color: "primary" }),
      text("names", "{{hostNames}}", 480, 200, "Abhaya Libre", 88, { bold: true }),
      text("invite", "උපන්දිනය සැමරීමට\nඅප හා එක්වන්න", 700, 140, "Noto Sans Sinhala", 44, { lineHeight: 1.45, color: "secondary" }),
      text("date", "{{date}}", 900, 60, "Noto Sans Sinhala", 38, { bold: true }),
      text("time", "{{time}}", 965, 50, "Noto Sans Sinhala", 36),
      text("venue", "{{venue}}", 1050, 60, "Noto Sans Sinhala", 40),
      text("address", "{{address}}", 1115, 100, "Noto Sans Sinhala", 30),
    ]),
  },
  {
    key: "corporate-modern-navy",
    name: "Boardroom",
    eventTypes: ["CORPORATE"],
    language: "en",
    style: "modern",
    design: {
      version: 1,
      width: 1512,
      height: 1080,
      language: "en",
      palette: PALETTES.navy,
      background: { type: "color", color: "#FFFFFF" },
      elements: [
        shape("panel", "rect", 0, 0, 620, 1080, { fill: "background" }),
        img("logo", "/templates/logo-placeholder.svg", 160, 120, 300, 120),
        text("label", "You are cordially invited to", 200, 60, "Montserrat", 30, { ...right, uppercase: true, letterSpacing: 6 }),
        text("title", "{{eventTitle}}", 280, 260, "Playfair Display", 80, { ...right, bold: true, lineHeight: 1.1 }),
        shape("bar", "rect", 680, 570, 120, 8, { fill: "primary" }),
        text("date", "{{date}}", 620, 60, "Montserrat", 36, { ...right, bold: true }),
        text("time", "{{time}}", 685, 50, "Montserrat", 32, right),
        text("venue", "{{venue}}", 770, 60, "Montserrat", 36, right),
        text("address", "{{address}}", 835, 100, "Montserrat", 28, right),
        text("host", "Hosted by {{hostNames}}", 900, 60, "Montserrat", 28, { x: 100, width: 420 }),
      ],
    },
  },
  {
    key: "corporate-minimal-mono",
    name: "Clean Corporate",
    eventTypes: ["CORPORATE", "OTHER"],
    language: "en",
    style: "minimal",
    design: portrait("en", "mono", [
      img("logo", "/templates/logo-placeholder.svg", 390, 140, 300, 120),
      text("label", "Invitation", 340, 60, "Montserrat", 30, { uppercase: true, letterSpacing: 18 }),
      text("title", "{{eventTitle}}", 430, 260, "Montserrat", 84, { bold: true, lineHeight: 1.1 }),
      shape("divider", "line", 490, 740, 100, 3, { stroke: "primary" }),
      text("date", "{{date}}", 800, 60, "Montserrat", 36, { bold: true }),
      text("time", "{{time}}", 865, 50, "Montserrat", 32),
      text("venue", "{{venue}}", 960, 60, "Montserrat", 36),
      text("address", "{{address}}", 1025, 100, "Montserrat", 28),
      text("host", "Hosted by {{hostNames}}", 1200, 60, "Montserrat", 28),
      shape("footer", "rect", 0, 1452, 1080, 60, { fill: "primary" }),
    ]),
  },
];
