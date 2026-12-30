import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_GUEST_PAGE,
  functionName,
  guestLocale,
  guestPageSchema,
  guestPath,
  missingGuestInfo,
  readCardByLanguage,
  readFunctionNames,
  readGuestPage,
  PAGE_STYLES,
  STYLE_TONES,
  styleTone,
  titleLines,
  siblingTemplateKey,
  visibleFunctions,
  whatsappNumber,
} from "./guest-page";

describe("guestLocale / guestPath", () => {
  const langs = ["si", "en"] as const;
  it("uses the event's first language without a segment, and only offered languages with one", () => {
    expect(guestLocale(undefined, langs)).toBe("si");
    expect(guestLocale([], langs)).toBe("si");
    expect(guestLocale(["en"], langs)).toBe("en");
    expect(guestLocale(["ta"], langs)).toBeNull();
    expect(guestLocale(["en", "x"], langs)).toBeNull();
  });
  it("builds paths without a segment for the default language", () => {
    expect(guestPath("a-b", "si", langs)).toBe("/e/a-b");
    expect(guestPath("a-b", "en", langs)).toBe("/e/a-b/en");
  });
});

describe("visibleFunctions", () => {
  const fns = [{ id: "poruwa" }, { id: "reception" }, { id: "homecoming" }];
  it("shows everything on the public link and only invited functions on a personal link", () => {
    expect(visibleFunctions(fns, null)).toEqual(fns);
    expect(visibleFunctions(fns, { invitations: [{ functionId: "homecoming" }, { functionId: "poruwa" }] })).toEqual([
      { id: "poruwa" },
      { id: "homecoming" },
    ]);
    expect(visibleFunctions(fns, { invitations: [] })).toEqual([]);
  });
});

describe("guest page settings", () => {
  it("falls back to defaults for missing or broken JSON", () => {
    expect(readGuestPage(null)).toEqual(DEFAULT_GUEST_PAGE);
    expect(readGuestPage({ sections: "nope" })).toEqual(DEFAULT_GUEST_PAGE);
  });

  it("requires every section exactly once (reorder, never drop or duplicate)", () => {
    const reordered = { ...DEFAULT_GUEST_PAGE, sections: [...DEFAULT_GUEST_PAGE.sections].reverse() };
    expect(guestPageSchema.safeParse(reordered).success).toBe(true);
    const dropped = { ...DEFAULT_GUEST_PAGE, sections: DEFAULT_GUEST_PAGE.sections.slice(1) };
    expect(guestPageSchema.safeParse(dropped).success).toBe(false);
    const duplicated = { ...DEFAULT_GUEST_PAGE, sections: [...DEFAULT_GUEST_PAGE.sections.slice(1), DEFAULT_GUEST_PAGE.sections[1]] };
    expect(guestPageSchema.safeParse(duplicated).success).toBe(false);
  });

  it("gives a page saved before a section existed that section, at the end", () => {
    const section = (key: string, visible = true) => ({ key, visible, title: "" });
    const saved = ["faq", "welcome", "schedule", "venue", "dressCode", "contact"].map((key) => section(key, key !== "faq"));
    const page = readGuestPage({ sections: saved, welcome: "Hello", dressCode: "", faq: [], contact: DEFAULT_GUEST_PAGE.contact, musicUrl: "" });
    expect(page.sections).toEqual([...saved, section("story"), section("gifts")]);
    expect(page.welcome).toBe("Hello");
    expect(page.style).toBe("classic");
    expect(page.dressColors).toEqual([]);
  });

  it("accepts a page style, dress colours and a story photo, and nothing else in their place", () => {
    const page = (patch: object) => guestPageSchema.safeParse({ ...DEFAULT_GUEST_PAGE, ...patch });
    for (const style of PAGE_STYLES) expect(page({ style }).success).toBe(true);
    expect(page({ style: "neon" }).success).toBe(false);
    expect(page({ dressColors: ["#6A1226", "#c98b8b"] }).success).toBe(true);
    expect(page({ dressColors: ["red"] }).success).toBe(false);
    expect(page({ dressColors: Array(7).fill("#000000") }).success).toBe(false);
    expect(page({ storyPhoto: "https://pub.r2.dev/us.jpg" }).success).toBe(true);
    expect(page({ storyPhoto: "javascript:alert(1)" }).success).toBe(false);
    const local = "/uploads/events/evt_1/media/ea6cf4b7-3b0a-4e37-b875-e97b8e7d3229";
    expect(page({ storyPhoto: `${local}.jpg` }).success).toBe(true);
    expect(page({ storyPhoto: `${local}.mp3` }).success).toBe(false);
  });

  it("keeps the colours handed to the opening scene the same as the style's own in themes.css", () => {
    const css = readFileSync("src/app/e/themes.css", "utf8");
    for (const [style, tone] of Object.entries(STYLE_TONES)) {
      const block = css.slice(css.indexOf(`[data-style="${style}"] {`)).split("}")[0];
      expect(block).toContain(`--g-ground: ${tone.ground};`);
      expect(block).toContain(`--g-ground-lit: ${tone.lit};`);
      expect(block).toContain(`--g-leaf: ${tone.paper};`);
      expect(existsSync(`public/guest/${style}.svg`), style).toBe(true);
    }
    expect(styleTone("classic")).toBeUndefined();
    expect(styleTone("lace")).toBe(STYLE_TONES.lace);
  });

  it("takes a cover photo only from the event's uploads", () => {
    const page = (coverPhoto: string) => guestPageSchema.safeParse({ ...DEFAULT_GUEST_PAGE, coverPhoto }).success;
    expect(page("/uploads/events/evt_1/media/ea6cf4b7-3b0a-4e37-b875-e97b8e7d3229.webp")).toBe(true);
    expect(page("/uploads/events/evt_1/media/../../secret.jpg")).toBe(false);
    expect(page("http://example.com/a.jpg")).toBe(false);
    expect(readGuestPage({ ...DEFAULT_GUEST_PAGE, coverPhoto: undefined }).coverPhoto).toBe("");
  });

  it("splits a couple's title into two lines and leaves other titles whole", () => {
    expect(titleLines("Amaya & Dinuk")).toEqual({ lines: ["Amaya", "Dinuk"], joiner: "&" });
    expect(titleLines("Sahan's 30th birthday")).toEqual({ lines: ["Sahan's 30th birthday"], joiner: null });
  });

  it("validates contact details and music URL", () => {
    const page = (patch: object) => guestPageSchema.safeParse({ ...DEFAULT_GUEST_PAGE, ...patch });
    expect(page({ contact: { ...DEFAULT_GUEST_PAGE.contact, phone: "+94 77 123 4567" } }).success).toBe(true);
    expect(page({ contact: { ...DEFAULT_GUEST_PAGE.contact, phone: "call me" } }).success).toBe(false);
    expect(page({ musicUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(page({ musicUrl: "https://pub.r2.dev/song.mp3" }).success).toBe(true);
    expect(page({ faq: [{ q: "", a: "x" }] }).success).toBe(false);
  });

  it("turns local Sri Lankan numbers into wa.me numbers", () => {
    expect(whatsappNumber("077 123 4567")).toBe("94771234567");
    expect(whatsappNumber("+44 7700 900123")).toBe("447700900123");
    // Every way a Sri Lankan mobile number shows up, including Excel dropping the leading 0.
    for (const typed of ["0771234567", "+94 77 123 4567", "+94 (0)77 123 4567", "0094771234567", "771234567", "94771234567"])
      expect(whatsappNumber(typed)).toBe("94771234567");
    expect(whatsappNumber("011 234 5678")).toBe("94112345678"); // landline
  });
});

describe("languages on the guest page", () => {
  it("shows a function's name in the guest's language when the host gave one", () => {
    const names = readFunctionNames({ si: { name: " පෝරුව චාරිත්‍රය " }, ta: { name: "" }, fr: { name: "x" } });
    expect(names).toEqual({ si: "පෝරුව චාරිත්‍රය" });
    const fn = { name: "Poruwa ceremony", names };
    expect(functionName(fn, "si")).toBe("පෝරුව චාරිත්‍රය");
    expect(functionName(fn, "ta")).toBe("Poruwa ceremony");
    expect(functionName({ name: "Reception" }, "si")).toBe("Reception");
    expect(readFunctionNames(null)).toEqual({});
    expect(readFunctionNames("si")).toEqual({});
  });

  it("reads which design is a language's card, ignoring anything else", () => {
    expect(readCardByLanguage({ si: "d2", ta: 5, xx: "d9" })).toEqual({ si: "d2" });
    expect(readCardByLanguage(null)).toEqual({});
  });

  it("finds a template's version in another language by its key", () => {
    expect(siblingTemplateKey("wedding-royal-doors", "si")).toBe("wedding-royal-doors-si");
    expect(siblingTemplateKey("wedding-royal-doors-si", "ta")).toBe("wedding-royal-doors-ta");
    expect(siblingTemplateKey("wedding-royal-doors-ta", "en")).toBe("wedding-royal-doors");
  });
});

describe("missingGuestInfo", () => {
  it("lists what guests look for that is still empty", () => {
    expect(missingGuestInfo(DEFAULT_GUEST_PAGE, [{ dressCode: null }])).toEqual(["welcome", "dressCode", "contact"]);
    const page = { ...DEFAULT_GUEST_PAGE, welcome: "Join us", contact: { ...DEFAULT_GUEST_PAGE.contact, email: "hosts@example.com" } };
    // A dress code on any function counts.
    expect(missingGuestInfo(page, [{ dressCode: null }, { dressCode: "Formal" }])).toEqual([]);
    expect(missingGuestInfo(page, [])).toEqual(["dressCode"]);
  });
});
