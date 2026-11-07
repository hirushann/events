import { describe, expect, it } from "vitest";
import { applyBrandKit, DEFAULT_BRAND_KIT, initials, kitFromPage } from "./brand";
import { adaptDoc, adaptPage } from "./formats";
import { commit, createHistory, redo, undo } from "./history";
import { designDocSchema, designSchema, type Design } from "./schema";
import { snap } from "./snap";

const page = (elements: unknown[] = []): Design =>
  designSchema.parse({
    version: 1,
    width: 1080,
    height: 1512,
    language: "en",
    palette: { primary: "#B08D57", secondary: "#E9DCC3", text: "#3B3127", background: "#FBF7F0" },
    background: { type: "color", color: "background" },
    elements,
  });
const text = (id: string, extra: object = {}) => ({ id, type: "text", x: 140, y: 400, width: 800, height: 200, text: "{{hostNames}}", font: "Playfair Display", size: 96, color: "primary", ...extra });

describe("design document", () => {
  it("reads a v1 single page as a one-page v2 document and fills editor defaults", () => {
    const v1 = { ...page([text("t1")]), version: 1 };
    const doc = designDocSchema.parse(v1);
    expect(doc.version).toBe(2);
    expect(doc.pages).toHaveLength(1);
    expect(doc.pages[0].elements[0]).toMatchObject({ locked: false, groupId: null });
  });

  it("requires every page to have the same size and at most 10 pages", () => {
    const a = page();
    expect(designDocSchema.safeParse({ version: 2, pages: [a, { ...a, height: 1080 }] }).success).toBe(false);
    expect(designDocSchema.safeParse({ version: 2, pages: Array(11).fill(a) }).success).toBe(false);
  });
});

describe("adapt to format", () => {
  it("keeps relative centres, scales uniformly and keeps full-width bands full width", () => {
    const band = { id: "b", type: "shape", shape: "rect", x: 0, y: 0, width: 1080, height: 100, fill: "primary" };
    const story = adaptPage(page([text("t1"), band]), 1080, 1920);
    const [t, b] = story.elements;
    expect(story).toMatchObject({ width: 1080, height: 1920 });
    // Centre (540, 500) → (540, 500 × 1920/1512 ≈ 634.9); scale = min(1, 1.27) = 1.
    expect(t).toMatchObject({ width: 800, height: 200, x: 140 });
    expect(t.y + t.height / 2).toBeCloseTo(634.9, 0);
    expect(b).toMatchObject({ x: 0, width: 1080 });

    const square = adaptPage(page([text("t1")]), 1080, 1080);
    expect(square.elements[0]).toMatchObject({ size: 68.6 }); // 96 × 1080/1512
  });

  it("adapts every page of a document", () => {
    const doc = adaptDoc({ version: 2, pages: [page(), page()] }, "thank_you");
    expect(doc.pages.map((p) => [p.width, p.height])).toEqual([[1512, 1080], [1512, 1080]]);
  });
});

describe("brand kit", () => {
  it("sets the palette, heading/body fonts and monogram, but keeps Sinhala/Tamil fonts", () => {
    const doc = applyBrandKit(
      { version: 2, pages: [page([text("h"), text("b", { size: 30 }), text("si", { font: "Abhaya Libre" }), text("m", { role: "monogram", text: "x" })])] },
      { ...DEFAULT_BRAND_KIT, headingFont: "Great Vibes", bodyFont: "Montserrat", monogram: { text: "A & D", font: "Dancing Script" } },
    );
    const [h, b, si, m] = doc.pages[0].elements as Extract<Design["elements"][number], { type: "text" }>[];
    expect(doc.pages[0].palette).toEqual(DEFAULT_BRAND_KIT.palette);
    expect([h.font, b.font, si.font]).toEqual(["Great Vibes", "Montserrat", "Abhaya Libre"]);
    expect(m).toMatchObject({ text: "A & D", font: "Dancing Script" });
    expect(initials(["Amaya", " dinuk"])).toBe("A & D");
  });

  it("starts from the page's own fonts, so applying an unedited kit keeps the typography", () => {
    const p = page([text("h", { font: "Great Vibes", size: 120 }), text("a", { font: "Cormorant Garamond", size: 30 }), text("b", { font: "Cormorant Garamond", size: 28 }), text("c", { font: "Lora", size: 20 })]);
    const kit = kitFromPage(p, ["Amaya", "Dinuk"]);
    expect(kit).toMatchObject({ headingFont: "Great Vibes", bodyFont: "Cormorant Garamond", monogram: { text: "A & D" }, palette: p.palette });
  });
});

describe("snap", () => {
  const pageSize = { width: 1080, height: 1512 };
  it("snaps centre to the page centre and edges to other elements, within the threshold", () => {
    const res = snap({ x: 437, y: 100, width: 200, height: 50 }, [{ x: 0, y: 300, width: 100, height: 100 }], pageSize, 6);
    expect(res.x).toBe(440); // centre 537 → 540
    expect(res.guides).toContainEqual({ orientation: "v", at: 540 });

    const edge = snap({ x: 700, y: 296, width: 100, height: 50 }, [{ x: 0, y: 300, width: 100, height: 100 }], pageSize, 6);
    expect(edge.y).toBe(300);
    expect(snap({ x: 700, y: 250, width: 100, height: 20 }, [], pageSize, 6).guides).toEqual([]);
  });
});

describe("history", () => {
  it("undoes, redoes and drops the redo branch on a new change", () => {
    let h = createHistory(1);
    h = commit(h, 2);
    h = commit(h, 3);
    h = undo(h);
    expect(h.present).toBe(2);
    h = redo(h);
    expect(h.present).toBe(3);
    h = undo(undo(h));
    h = commit(h, 9);
    expect(h).toEqual({ past: [1], present: 9, future: [] });
    expect(undo(createHistory(1)).present).toBe(1);
  });
});
