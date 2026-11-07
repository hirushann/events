import { describe, expect, it } from "vitest";
import en from "./messages/en.json";
import { pickMessages } from "./pick";

describe("pickMessages", () => {
  it("keeps only the requested namespaces, including nested paths", () => {
    const picked = pickMessages(en, ["errors", "guest.sections", "missing.path"]);
    expect(Object.keys(picked).sort()).toEqual(["errors", "guest"]);
    expect(Object.keys(picked.guest as object)).toEqual(["sections"]);
    expect(picked.errors).toBe(en.errors);
  });

  it("is much smaller than the full message file", () => {
    const size = (o: unknown) => JSON.stringify(o).length;
    expect(size(pickMessages(en, ["errors", "languages", "guests"]))).toBeLessThan(size(en) / 3);
  });
});
