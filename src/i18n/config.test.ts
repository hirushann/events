import { describe, expect, it } from "vitest";
import en from "./messages/en.json";
import si from "./messages/si.json";
import ta from "./messages/ta.json";
import { resolveLocale } from "./config";

describe("resolveLocale", () => {
  it("prefers a valid cookie", () => {
    expect(resolveLocale("si", "ta,en")).toBe("si");
  });
  it("ignores an unknown cookie and uses Accept-Language by weight", () => {
    expect(resolveLocale("fr", "fr-FR,en;q=0.5,ta-LK;q=0.8")).toBe("ta");
  });
  it("falls back to English", () => {
    expect(resolveLocale(undefined, "fr,de")).toBe("en");
    expect(resolveLocale(null, null)).toBe("en");
  });
});

const keys = (o: object, p = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));

describe("message files", () => {
  it.each([["si", si], ["ta", ta]])("%s has the same keys as en", (_, messages) => {
    expect(keys(messages).sort()).toEqual(keys(en).sort());
  });
});
