import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND, MARK, petalPath } from "./brand";

const css = readFileSync("src/app/globals.css", "utf8");
/** The custom properties set in a block of globals.css, following var() references one level. */
const tokens = (selector: string) => {
  const body = css.slice(css.indexOf(`\n${selector} {`)).split("\n}")[0];
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]));
};
const root = tokens(":root");
const guest: Record<string, string> = { ...root, ...tokens("[data-guest]") };
const app: Record<string, string> = { ...root, ...tokens("[data-app]") };
const value = (set: Record<string, string>, name: string): string => {
  const v = set[name];
  const ref = /^var\(--([\w-]+)\)$/.exec(v ?? "");
  return ref ? value(set, ref[1]) : v;
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt((hex.length === 4 ? hex.replace(/\w/g, "$&$&") : hex).slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const hue = (hex: string) => {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  return ((max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360;
};

describe("brand colours", () => {
  it("are the same in globals.css as here", () => {
    for (const [name, hex] of Object.entries(BRAND)) expect(value(root, name)?.toLowerCase(), name).toBe(hex);
  });

  // [text, background, minimum]: 4.5 for text of any size, 3 for 24px and up and for the edges of controls.
  const pairs: [string, string, number][] = [
    ["primary-foreground", "primary", 4.5],
    ["primary-foreground", "nelum-deep", 4.5],
    ["rice", "nelum", 4.5],
    ["rice", "plum", 4.5],
    ["petal", "plum", 4.5],
    ["nelum", "rice", 4.5],
    ["nelum", "card", 4.5],
    ["plum", "flame", 4.5],
    ["foreground", "background", 4.5],
    ["foreground", "petal", 4.5],
    ["foreground", "muted", 4.5],
    ["muted-foreground", "background", 4.5],
    ["muted-foreground", "muted", 4.5],
    ["muted-foreground", "petal", 4.5],
    ["accent-foreground", "accent", 4.5],
    ["flame-deep", "rice", 4.5],
    ["flame-deep", "petal", 4.5],
    ["destructive", "background", 4.5],
    ["success", "background", 4.5],
    ["warning", "background", 4.5],
    ["nelum", "petal", 3],
    ["petal", "nelum", 3],
    ["input", "background", 3],
    ["ring", "background", 3],
  ];
  it.each(pairs)("%s on %s reads", (fg, bg, min) => {
    expect(contrast(value(root, fg), value(root, bg))).toBeGreaterThanOrEqual(min);
  });

  it("keep guest pages readable, quiet, and free of pink", () => {
    for (const [fg, bg, min] of [["primary-foreground", "primary", 4.5], ["foreground", "background", 4.5], ["muted-foreground", "background", 4.5], ["ring", "background", 3]] as const)
      expect(contrast(value(guest, fg), value(guest, bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(min);
    expect(value(guest, "primary").toLowerCase()).toBe(BRAND.plum);
    expect(value(guest, "background").toLowerCase()).toBe(BRAND.guest);
  });

  // The host app's neutral version of the palette.
  it.each([
    ["foreground", "background", 4.5],
    ["foreground", "muted", 4.5],
    ["foreground", "accent", 4.5],
    ["muted-foreground", "background", 4.5],
    ["muted-foreground", "muted", 4.5],
    ["muted-foreground", "card", 4.5],
    ["primary", "accent", 4.5],
    ["primary", "background", 4.5],
    ["success", "background", 4.5],
    ["warning", "background", 4.5],
    ["destructive", "background", 4.5],
    ["input", "background", 3],
    ["input", "card", 3],
  ] as const)("in the app, %s on %s reads", (fg, bg, min) => {
    expect(contrast(value(app, fg), value(app, bg))).toBeGreaterThanOrEqual(min);
  });

  it("don't let a waiting state look like an error", () => {
    const apart = Math.abs(hue(value(root, "muted")) - hue(value(root, "destructive")));
    expect(Math.min(apart, 360 - apart)).toBeGreaterThan(40);
  });
});

// Invitation cards and the opening scenes keep their own colours (some of them were the old brand's).
const CARD_CODE = [/^src\/lib\/design\//, /^src\/app\/e\/\[slug\]\/(envelope|scenes|gateway)\.tsx$/, /^src\/components\/home\/(invite-card|occasions|anatomy)\.tsx?$/];
const OLD_NAMES = /(?:[\w\]]-|--)(alabaster|paper|ink|stone|ceylon|brass|brass-deep|cinnamon)\b(?!-)|font-(atelier|display)\b|shadow-paper/;
const OLD_VALUES = /#(143d32|b69658|faf8f5|f2ede4|171513|5e5852|7a5f24|9e472a|c9a961|e3c583|8a6d2f|030d0a|123a2f|04130f)\b/i;

it("leaves none of the old look outside invitation cards", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((f) => join("src", f).replaceAll("\\", "/"))
    .filter((f) => /\.(tsx?|css|svg)$/.test(f) && !f.startsWith("src/generated/") && !/\.test\.tsx?$/.test(f));
  expect(files.length).toBeGreaterThan(200);
  const left = files.flatMap((f) =>
    readFileSync(f, "utf8")
      .split("\n")
      .flatMap((line, i) => ((OLD_NAMES.test(line) && !CARD_CODE[1].test(f)) || (OLD_VALUES.test(line) && !CARD_CODE.some((x) => x.test(f))) ? [`${f}:${i + 1} ${line.trim().slice(0, 120)}`] : [])),
  );
  expect(left).toEqual([]);
});

it("draws the browser icon from the mark's own petal", () => {
  const icon = readFileSync("src/app/icon.svg", "utf8");
  expect(icon).toContain(petalPath(84, 25));
  expect(icon.toLowerCase()).toContain(BRAND.nelum);
  expect(MARK.middle.d).toBe("M0 0C22 -21.28 20.24 -50.16 0 -76C-20.24 -50.16 -22 -21.28 0 0Z");
});

it("keeps the mark a client component, so two marks on a page never share a mask", () => {
  expect(readFileSync("src/components/logo-mark.tsx", "utf8")).toMatch(/^"use client";/);
});
