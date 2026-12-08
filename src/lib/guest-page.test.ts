import { describe, expect, it } from "vitest";
import {
  DEFAULT_GUEST_PAGE,
  guestLocale,
  guestPageSchema,
  guestPath,
  readGuestPage,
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
