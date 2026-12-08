import { expect, it } from "vitest";
import { auspiciousKind, slugify, slugSchema, wizardPrefill } from "./events";

it("slugifies names", () => {
  expect(slugify("Kasun & Nadeesha")).toBe("kasun-nadeesha");
  expect(slugify("  Zoë  Fernando ")).toBe("zoe-fernando");
  expect(slugify("කසුන්")).toBe("");
  expect(slugify("a".repeat(59) + " b").length).toBeLessThanOrEqual(60);
  expect(slugSchema.safeParse(slugify("a".repeat(59) + " b")).success).toBe(true);
});

it("accepts only 3–60 char lowercase slugs without edge hyphens", () => {
  for (const ok of ["abc", "kasun-nadeesha-2026", "a".repeat(60)]) expect(slugSchema.safeParse(ok).success).toBe(true);
  for (const bad of ["ab", "-abc", "abc-", "a b", "a/b", "a".repeat(61), "කසුන්"]) expect(slugSchema.safeParse(bad).success).toBe(false);
  expect(slugSchema.parse(" Kasun ")).toBe("kasun");
});

it("takes wizard defaults from home-page links and drops anything invalid", () => {
  expect(wizardPrefill({ type: "WEDDING", a: " Nethmi ", b: "Sahan", lang: "si", tpl: "wedding-royal-doors" })).toEqual({
    type: "WEDDING",
    template: "wedding-royal-doors",
    honorees: ["Nethmi", "Sahan"],
    extraLanguage: "si",
  });
  expect(wizardPrefill({ type: "PARTY", a: ["x", "y"], lang: "fr", tpl: "../x" })).toEqual({
    type: undefined,
    template: undefined,
    honorees: ["", ""],
    extraLanguage: undefined,
  });
  expect(wizardPrefill({ a: "x".repeat(200) }).honorees[0]).toHaveLength(90);
});

it("asks for an auspicious time only where the ceremony uses one", () => {
  expect(auspiciousKind("WEDDING", "poruwa")).toBe("nekath");
  expect(auspiciousKind("ENGAGEMENT", "hindu")).toBe("muhurtham");
  for (const c of ["church", "nikah", "civil", "other", null] as const) expect(auspiciousKind("WEDDING", c)).toBeNull();
  expect(auspiciousKind("HOMECOMING", null)).toBe("nekath");
  expect(auspiciousKind("BIRTHDAY", "poruwa")).toBeNull(); // a stray style on a non-wedding type is ignored
});
