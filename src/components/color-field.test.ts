import { describe, expect, it } from "vitest";
import { hexToHsv, hsvToHex } from "./color-field";

describe("colour picker maths", () => {
  it("reads the brand colours", () => {
    expect(hexToHsv("#FF0000")).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv("#000000")).toEqual({ h: 0, s: 0, v: 0 });
    const green = hexToHsv("#143D32");
    expect(Math.round(green.h)).toBe(164);
  });

  it("gives back the same colour it was given", () => {
    for (const hex of ["#143D32", "#B69658", "#FAF8F5", "#7A5F24", "#000000", "#FFFFFF", "#0091FF"]) expect(hsvToHex(hexToHsv(hex))).toBe(hex);
  });

  it("keeps the hue when the shade passes through grey", () => {
    expect(hsvToHex({ h: 200, s: 0, v: 0.5 })).toBe("#808080");
  });
});
