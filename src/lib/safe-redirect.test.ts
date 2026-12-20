import { expect, it } from "vitest";
import { safeRedirect } from "./safe-redirect";

it("keeps same-origin paths and rejects everything else", () => {
  expect(safeRedirect("/dashboard/settings?x=1")).toBe("/dashboard/settings?x=1");
  expect(safeRedirect("/dashboard/events/e1/plan#pay")).toBe("/dashboard/events/e1/plan#pay");
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "/\r//evil.com", "", null, undefined]) {
    expect(safeRedirect(bad)).toBe("/dashboard/events");
  }
});
