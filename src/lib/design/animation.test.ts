import { describe, expect, it } from "vitest";
import { STARTER_TEMPLATES } from "../../../prisma/templates";
import { ANIMATION_CSS, designText, designToHtml } from "./render-html";
import { designSchema, fontsCssUrl, hasAnimation } from "./schema";

const base = designSchema.parse({
  version: 1,
  width: 1000,
  height: 1400,
  language: "en",
  palette: { primary: "#aa0000", secondary: "#00aa00", text: "#111111", background: "#ffffff" },
  background: { type: "color", color: "background" },
  elements: [
    { id: "names", type: "text", text: "{{hostNames}}", x: 100, y: 200, width: 800, height: 200, font: "Lora", size: 80, color: "primary" },
    { id: "leaf", type: "image", src: "/templates/leaves.svg", x: 0, y: 0, width: 200, height: 100 },
  ],
});

describe("animation", () => {
  it("old designs parse with everything still", () => {
    expect(base.effect).toBe("none");
    expect(base.elements.every((el) => el.enter === "none" && el.enterDelay === 0 && el.loop === "none")).toBe(true);
    expect(hasAnimation(base)).toBe(false);
  });

  it("exports and thumbnails stay exactly the still card", () => {
    const moving = { ...base, effect: "petals" as const, elements: base.elements.map((el) => ({ ...el, enter: "pop" as const, loop: "float" as const })) };
    const still = designToHtml(moving, { hostNames: "Nethmi & Sahan" });
    expect(still).toBe(designToHtml(base, { hostNames: "Nethmi & Sahan" }));
    expect(still).not.toContain("da-");
  });

  it("wraps elements in entrance and loop layers around their own centre, with the delay", () => {
    const design = {
      ...base,
      elements: [{ ...base.elements[0], enter: "pop" as const, enterDelay: 0.5, loop: "float" as const }, base.elements[1]],
    };
    expect(hasAnimation(design)).toBe(true);
    const html = designToHtml(design, { hostNames: "Nethmi & Sahan" }, undefined, { animate: true });
    expect(html).toContain('class="da-e da-e-pop" style="transform-origin:500px 300px;animation-delay:0.5s"');
    // The loop starts once the entrance (0.9 s) has finished.
    expect(html).toContain('class="da-l da-l-float" style="transform-origin:500px 300px;animation-delay:1.4s"');
    expect(html.match(/da-e /g)).toHaveLength(1); // the still leaf is not wrapped
  });

  it("names each animation with the same specificity as the base rule, so the shorthand can't reset it", () => {
    expect(ANIMATION_CSS).not.toMatch(/(^|})\.da-[elp]-/m);
  });

  it("draws the page effect the same way every time", () => {
    const design = { ...base, effect: "confetti" as const };
    const a = designToHtml(design, {}, undefined, { animate: true });
    expect(a).toBe(designToHtml(design, {}, undefined, { animate: true }));
    expect(a.match(/class="da-p"/g)).toHaveLength(18);
    expect(hasAnimation(design)).toBe(true);
  });

  it("cuts guest-page fonts to the card's own characters, capitals included", () => {
    const text = designText(base, { hostNames: "Nethmi & Sahan" });
    expect(text).toContain("NETHMI");
    const url = new URL(fontsCssUrl(["Lora"], "abca"));
    expect(url.searchParams.get("text")).toBe("abc");
  });

  it("starter templates all move, and stay valid", () => {
    for (const t of STARTER_TEMPLATES) {
      const design = designSchema.parse(t.design);
      expect(hasAnimation(design), t.key).toBe(true);
      // Every line of text makes an entrance of its own.
      for (const el of design.elements) if (el.type === "text") expect(el.enter, `${t.key} ${el.id}`).not.toBe("none");
    }
  });
});
