import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser } from "playwright-core";
import { designToHtml, FIT_TEXT_JS, fontsUsed, type PlaceholderData } from "@/lib/design/render-html";
import { designDocSchema, fontsCssUrl, type Design, type DesignDoc } from "@/lib/design/schema";
import { db } from "./db";
import { readLocal } from "./local-uploads";
import { publicHost, publicUrl, putObject, storageConfigured } from "./storage";

// Why headless Chromium (not satori/@vercel/og): satori has no OpenType shaping, so Sinhala and Tamil
// conjuncts render wrong, and it can't make a vector PDF. Chromium renders the exact HTML the editor
// previews (designToHtml), shapes every script correctly and prints a vector PDF.
// Needs a Chromium binary on the server: `npx playwright install --with-deps chromium`.

export type RenderFormat = "png" | "pdf" | "jpg"; // jpg: guest page card and link previews (smaller)
type RenderUrls = Partial<Record<RenderFormat, { hash: string; url: string }>>;

// Canvas px per printed inch: 1080×1512 prints at 5×7 in. Chromium lays out at 96 px/in, so PDFs scale by 96/DPI.
const DPI = 216;
const RENDER_VERSION = 3; // bump to invalidate cached renders when the renderer changes
const MIME: Record<string, string> = { svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

let browser: Promise<Browser> | null = null;
function getBrowser() {
  browser ??= chromium
    .launch()
    // Local development without `npx playwright install`: use the machine's own Chrome if there is one.
    .catch((e) => (process.env.NODE_ENV === "production" ? Promise.reject(e) : chromium.launch({ channel: "chrome" })))
    .then(
      (b) => {
        b.on("disconnected", () => (browser = null));
        return b;
      },
      (e) => {
        browser = null; // don't keep a failed launch: the next render tries again
        throw e;
      },
    );
  return browser;
}

// Bundled template art and prototype-mode local uploads become data URIs so Chromium never calls back into the app.
async function inlineTemplateArt(design: Design) {
  const srcs = [
    ...design.elements.flatMap((el) => (el.type === "image" ? [el.src] : [])),
    ...(design.background.type === "image" ? [design.background.src] : []),
  ].filter((src) => src.startsWith("/templates/") || src.startsWith("/uploads/")); // schema restricts both shapes
  const entries = await Promise.all(
    [...new Set(srcs)].map(async (src) => {
      const file = src.startsWith("/uploads/") ? await readLocal(src.slice("/uploads/".length)) : await readFile(path.join(process.cwd(), "public", src));
      return file ? ([src, `data:${MIME[src.split(".").pop()!]};base64,${Buffer.from(file).toString("base64")}`] as const) : null;
    }),
  );
  return new Map(entries.filter((e) => e !== null));
}

/**
 * PNG/JPG of one page, or a PDF of all pages (one PDF page each, vector, at print size).
 */
export async function renderDesign(pages: Design[], data: PlaceholderData, format: RenderFormat): Promise<Buffer> {
  const [first] = pages;
  const arts = await Promise.all(pages.map(inlineTemplateArt));
  const art = new Map(arts.flatMap((m) => [...m]));
  const fonts = [...new Set(pages.flatMap(fontsUsed))];
  const body = pages
    .map((p) => `<div style="break-after:page">${designToHtml(p, data, (src) => art.get(src) ?? src)}</div>`)
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${fontsCssUrl(fonts)}"><style>html,body{margin:0}</style></head><body>${body}</body></html>`;
  // Only fonts and our own uploads may load: design JSON is user-controlled, so no other hosts (SSRF).
  const allowed = new Set(["fonts.googleapis.com", "fonts.gstatic.com", publicHost()].filter(Boolean));

  const context = await (await getBrowser()).newContext({ viewport: { width: first.width, height: first.height } });
  try {
    const page = await context.newPage();
    await page.route("**/*", (route) =>
      allowed.has(new URL(route.request().url()).host) ? route.continue() : route.abort(),
    );
    await page.setContent(html, { waitUntil: "networkidle", timeout: 20_000 });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(FIT_TEXT_JS); // long names shrink to their box, as they do on screen
    const clip = { x: 0, y: 0, width: first.width, height: first.height };
    if (format === "png") return await page.screenshot({ type: "png", clip });
    if (format === "jpg") return await page.screenshot({ type: "jpeg", quality: 82, clip });
    return await page.pdf({
      width: `${first.width / DPI}in`,
      height: `${first.height / DPI}in`,
      scale: 96 / DPI,
      printBackground: true,
    });
  } finally {
    await context.close();
  }
}

const CONTENT_TYPE: Record<RenderFormat, string> = { png: "image/png", pdf: "application/pdf", jpg: "image/jpeg" };

/** Cache key for a render: changes when the pages or the event data they show change. */
export function renderHash(pages: Design | Design[], data: PlaceholderData): string {
  return createHash("sha256").update(JSON.stringify({ design: pages, data, v: RENDER_VERSION })).digest("hex").slice(0, 16);
}

// shortcut: without R2 (local dev) renders are memoised in-process so the guest page isn't re-rendered per view; R2 is the real cache.
const memo = new Map<string, Buffer>();

/** Pages a render covers: every page for a PDF, else the one page asked for (default the first). */
export function renderPages(doc: DesignDoc, format: RenderFormat, page = 0): Design[] | null {
  if (format === "pdf") return doc.pages;
  return doc.pages[page] ? [doc.pages[page]] : null;
}

/**
 * Cached render of a design (first page for PNG/JPG, all pages for PDF). The cache key covers the pages and the
 * event data they show, so editing either re-renders. With R2 configured the file is stored and its URL kept in
 * Design.renderUrls (only the first page's images are kept there); without it (local dev) the bytes are just
 * returned. Callers must have checked access to the design's event.
 */
export async function getRender(
  row: { id: string; eventId: string; design: unknown; renderUrls: unknown },
  data: PlaceholderData,
  format: RenderFormat,
  downloadName?: string, // sets Content-Disposition: attachment on the stored file
  page = 0,
): Promise<{ url?: string; body?: Buffer } | null> {
  const pages = renderPages(designDocSchema.parse(row.design), format, page);
  if (!pages) return null;
  const hash = renderHash(pages, data);
  const storeKey = page === 0 || format === "pdf" ? format : null; // later pages: rendered on demand, not stored
  const cached = storeKey && (row.renderUrls as RenderUrls | null)?.[storeKey];
  if (cached && cached.hash === hash) return { url: cached.url };

  if (!storageConfigured() || !storeKey) {
    const memoKey = `${row.id}:${hash}:${format}`;
    const body = memo.get(memoKey) ?? (await renderDesign(pages, data, format));
    if (memo.size > 50) memo.delete(memo.keys().next().value!);
    memo.set(memoKey, body);
    return { body };
  }

  const body = await renderDesign(pages, data, format);
  const key = `events/${row.eventId}/renders/${row.id}-${hash}.${format}`;
  await putObject(key, body, CONTENT_TYPE[format], downloadName && `attachment; filename="${downloadName}.${format}"`);
  const url = publicUrl(key);
  // Re-read so a concurrent render of the other format isn't overwritten.
  const latest = await db.design.findUnique({ where: { id: row.id }, select: { renderUrls: true } });
  await db.design.update({
    where: { id: row.id },
    data: { renderUrls: { ...(latest?.renderUrls as RenderUrls | null), [format]: { hash, url } } },
  });
  return { url, body };
}

/** A4 PDF of trusted, self-contained HTML (e.g. guest list export). Only Google Fonts may load, for Sinhala/Tamil shaping. */
export async function htmlToPdf(html: string): Promise<Buffer> {
  const context = await (await getBrowser()).newContext();
  try {
    const page = await context.newPage();
    await page.route("**/*", (route) =>
      ["fonts.googleapis.com", "fonts.gstatic.com"].includes(new URL(route.request().url()).host) ? route.continue() : route.abort(),
    );
    await page.setContent(html, { waitUntil: "networkidle", timeout: 20_000 });
    await page.evaluate(() => document.fonts.ready);
    return await page.pdf({ format: "A4", printBackground: true, margin: { top: "12mm", bottom: "12mm", left: "10mm", right: "10mm" } });
  } finally {
    await context.close();
  }
}
