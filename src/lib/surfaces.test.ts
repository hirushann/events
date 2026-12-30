import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The host app's surfaces have one look each, defined once in globals.css (.panel, .popup, .dialog, .tip, .notice).
// These checks keep pages from restating them with one-off shadows, popup styles or control sizes.
const css = readFileSync("src/app/globals.css", "utf8");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "home" ? [] : files(join(dir, e.name))) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : []));
const host = [...files("src/app/(app)"), ...files("src/components")].map((path) => ({ path, text: readFileSync(path, "utf8") }));
const using = (pattern: RegExp) => host.filter((f) => pattern.test(f.text)).map((f) => f.path);

describe("host surfaces", () => {
  it("defines each shared surface", () => {
    for (const name of ["panel", "panel-split", "panel-link", "row-link", "notice", "popup", "popup-item", "overlay", "dialog", "tip"]) expect(css, name).toContain(`\n  .${name} {`);
  });

  it("uses the four named shadows, not Tailwind's defaults", () => {
    expect(using(/(?<![\w:-])shadow-(xs|sm|md|lg|xl|2xl)(?![\w-])/)).toEqual([]);
  });

  it("draws every menu, select list, popover and dialog with the shared classes", () => {
    const popups = host.flatMap((f) => [...f.text.matchAll(/<[A-Z]\w*\.Popup\b[^>]*>/g)].map((m) => ({ path: f.path, tag: m[0] })));
    expect(popups.length).toBeGreaterThan(5);
    // A class held in a constant (className={menuPopup}) is checked where the constant is written.
    const bare = popups.filter(({ tag }) => /className="/.test(tag) && !/className="(popup|dialog|tip)\b/.test(tag));
    expect(bare).toEqual([]);
  });

  it("gives buttons and inputs the same height and corner", () => {
    const input = readFileSync("src/components/ui/input.tsx", "utf8");
    expect(input).toMatch(/"h-10 [^"]*rounded-xl/);
    expect(css).toMatch(/\.btn \{\s*@apply [^;]*rounded-xl/);
    expect(css).toMatch(/\.btn-lg \{\s*height: 2\.5rem;/);
  });
});
