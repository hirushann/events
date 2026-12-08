import { describe, expect, it } from "vitest";
import { STARTER_TEMPLATES } from "../../../prisma/templates";
import { placeholderData } from "./data";
import { designToHtml, fillText, PLACEHOLDERS } from "./render-html";
import { sceneKind } from "@/app/e/[slug]/scene-kind";
import en from "@/i18n/messages/en.json";
import si from "@/i18n/messages/si.json";
import ta from "@/i18n/messages/ta.json";
import { designSchema, ENTRANCES, fontsCssUrl, FONTS, type Design } from "./schema";

const base = (elements: unknown[]): Design =>
  designSchema.parse({
    version: 1,
    width: 1080,
    height: 1512,
    language: "en",
    palette: { primary: "#B08D57", secondary: "#E9DCC3", text: "#3B3127", background: "#FBF7F0" },
    background: { type: "color", color: "background" },
    elements,
  });

describe("starter templates", () => {
  it("has valid templates with unique keys, each with its own entrance", () => {
    expect(STARTER_TEMPLATES.length).toBeGreaterThan(0);
    expect(new Set(STARTER_TEMPLATES.map((t) => t.key)).size).toBe(STARTER_TEMPLATES.length);
    for (const t of STARTER_TEMPLATES) {
      const design = designSchema.parse(t.design);
      expect(design.language).toBe(t.language);
      expect(design.entrance, t.key).not.toBe("envelope");
      // Every template has at least one replaceable image and only known placeholders.
      expect(design.elements.some((el) => el.type === "image")).toBe(true);
      for (const el of design.elements) {
        if (el.type !== "text") continue;
        for (const [, key] of el.text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) expect(PLACEHOLDERS).toContain(key);
      }
    }
  });

  it("covers weddings", () => {
    expect(STARTER_TEMPLATES.flatMap((t) => t.eventTypes)).toContain("WEDDING");
  });

  it("uses fonts that support the template's script", () => {
    for (const t of STARTER_TEMPLATES.filter((t) => t.language !== "en")) {
      for (const el of t.design.elements) {
        if (el.type === "text" && /[^\x00-\x7F]/.test(el.text)) {
          expect(FONTS[el.font as keyof typeof FONTS].script).toBe(t.language === "si" ? "sinhala" : "tamil");
        }
      }
    }
  });
});

describe("entrance", () => {
  it("defaults to the envelope, so designs saved before entrances existed still open", () => {
    expect(base([]).entrance).toBe("envelope");
    expect(designSchema.safeParse({ ...base([]), entrance: "portal" }).success).toBe(false);
  });

  it("has a name for the editor in every language, and a hint for guests on the illustrated scenes", () => {
    for (const messages of [en, si, ta]) {
      for (const entrance of ENTRANCES) {
        expect(messages.design.animation.entrances[entrance], entrance).toBeTruthy();
        const scene = sceneKind(entrance);
        if (scene) expect(messages.guest.openHint[scene], scene).not.toMatch(/TODO/);
      }
    }
    expect(sceneKind("doors")).toBeNull();
  });
});

describe("fillText", () => {
  it("fills known placeholders and leaves unknown ones", () => {
    expect(fillText("{{hostNames}} · {{ date }} · {{foo}}", { hostNames: "A & B", date: "Sat" })).toBe("A & B · Sat · {{foo}}");
  });
  it("hides a line whose placeholders are all empty", () => {
    expect(fillText("Nekath {{nekath}}", { nekath: "" })).toBeNull();
    expect(fillText("{{time}} / {{nekath}}", { time: "10:00" })).toBe("10:00 / ");
    expect(fillText("Plain text", {})).toBe("Plain text");
  });
});

describe("designToHtml", () => {
  it("escapes user text so it cannot inject markup", () => {
    const html = designToHtml(
      base([{ id: "t", type: "text", text: '<img src=x onerror="alert(1)">{{hostNames}}', x: 0, y: 0, width: 10, height: 10, font: "Lora", size: 20, color: "text" }]),
      { hostNames: "</span><script>x</script>" },
    );
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&#60;script&#62;");
  });

  it("resolves palette keys, sizes the canvas and positions elements", () => {
    const html = designToHtml(
      base([
        { id: "s", type: "shape", shape: "ellipse", x: 10, y: 20, width: 30, height: 40, rotation: 15, fill: "primary" },
        { id: "i", type: "image", src: "/templates/lotus.svg", x: 0, y: 0, width: 5, height: 5 },
      ]),
      {},
      (src) => `resolved:${src}`,
    );
    expect(html).toContain("width:1080px;height:1512px;background:#FBF7F0");
    expect(html).toContain("left:10px;top:20px;width:30px;height:40px;transform:rotate(15deg)");
    expect(html).toContain("background:#B08D57");
    expect(html).toContain("border-radius:50%");
    expect(html).toContain('src="resolved:/templates/lotus.svg"');
  });
});

describe("schema", () => {
  it("rejects non-https and non-template image sources and unknown fonts", () => {
    const img = (src: string) => ({ id: "i", type: "image", src, x: 0, y: 0, width: 5, height: 5 });
    for (const src of ["http://169.254.169.254/latest", "javascript:alert(1)", "/etc/passwd", "/templates/../x.svg", "file:///x"]) {
      expect(() => base([img(src)])).toThrow();
    }
    expect(() => base([img("https://pub.example.r2.dev/a.png")])).not.toThrow();
    expect(() => base([{ id: "t", type: "text", text: "x", x: 0, y: 0, width: 1, height: 1, font: "Comic Sans", size: 10, color: "text" }])).toThrow();
  });

  it("builds a Google Fonts URL that only asks for weights the family has", () => {
    const url = fontsCssUrl(["Great Vibes", "Abhaya Libre"]);
    expect(url).toContain("family=Abhaya+Libre:wght@400;700");
    expect(url).toMatch(/family=Great\+Vibes&/);
  });
});

describe("placeholderData", () => {
  const event = { title: "Amaya & Dinuk", honorees: ["Amaya", "Dinuk"], timezone: "Asia/Colombo" };
  const fn = {
    startsAt: new Date("2027-02-14T04:30:00Z"),
    auspiciousAt: new Date("2027-02-14T04:47:00Z"),
    venueName: "Cinnamon Grand",
    venueAddress: null,
  };
  it("formats in the event's zone and the design's language", () => {
    const en = placeholderData(event, fn, "en");
    expect(en).toMatchObject({ hostNames: "Amaya & Dinuk", time: "10:00", nekath: "10:17", venue: "Cinnamon Grand", address: "" });
    expect(en.date).toContain("14 February 2027");
    expect(placeholderData(event, fn, "si").date).not.toBe(en.date); // Sinhala month/day names
  });
  it("works before any function exists", () => {
    expect(placeholderData({ ...event, honorees: null }, undefined, "en")).toMatchObject({ hostNames: "Amaya & Dinuk", date: "", nekath: "" });
  });
});
