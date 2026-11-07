import { expect, it } from "vitest";
import { slugify, slugSchema } from "./events";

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
