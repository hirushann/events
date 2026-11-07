import { expect, it } from "vitest";
import { safeRedirect } from "./safe-redirect";

it("keeps same-origin paths and rejects everything else", () => {
  expect(safeRedirect("/dashboard/settings?x=1")).toBe("/dashboard/settings?x=1");
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "", null, undefined]) {
    expect(safeRedirect(bad)).toBe("/dashboard/events");
  }
});
