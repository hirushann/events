"use client";

import {
  Check,
  Copy,
  Download,
  Group as GroupIcon,
  Lock,
  Maximize,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  Ungroup,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Select, useErrorText } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { applyBrandKit, type BrandKit } from "@/lib/design/brand";
import { FORMAT_KEYS, type FormatKey } from "@/lib/design/formats";
import { commit, createHistory, redo, undo, type History } from "@/lib/design/history";
import { fontsUsed, type PlaceholderData } from "@/lib/design/render-html";
import { fontsCssUrl, MAX_PAGES, type Design, type DesignDoc, type DesignElement } from "@/lib/design/schema";
import { cn } from "@/lib/utils";
import { adaptDesign, createUpload, deleteDesign, getVersion, removeBackground, saveBrandKit, saveDesign, setCardDesign, type VersionInfo } from "./actions";
import type { Patch } from "./canvas";
import { AnimationPreview, BackgroundPanel, CommonPanel, EffectPanel, ImagePanel, PaletteEditor, ShapePanel, TextPanel } from "./panels";
import { AddPanel, BrandPanel, LayersPanel, PagesStrip, VersionsPanel, type NewElement } from "./side-panels";

// Konva needs the DOM; keep it out of the server render and the initial bundle.
const DesignCanvas = dynamic(() => import("./canvas").then((m) => m.DesignCanvas), {
  ssr: false,
  loading: () => <div className="h-96 w-full animate-pulse rounded-lg bg-muted" />,
});

type Props = {
  eventId: string;
  designId: string;
  format: FormatKey;
  designs: { id: string; format: FormatKey; name: string | null }[];
  initial: DesignDoc;
  data: PlaceholderData;
  canUpload: boolean;
  bgRemoval: boolean;
  brandKit: BrandKit;
  versions: VersionInfo[];
  revision: number;
  /** This design is the invitation guests see (cards only). */
  isCard: boolean;
};

const newId = () => `el-${crypto.randomUUID().slice(0, 12)}`;
const AUTOSAVE_MS = 1200;
const TABS = ["add", "layers", "brand", "history"] as const;
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function DesignEditor({ eventId, designId, format, designs, initial, data, canUpload, bgRemoval, brandKit, versions: initialVersions, revision, isCard }: Props) {
  const t = useTranslations("design");
  const errorText = useErrorText();
  const router = useRouter();
  const [history, setHistory] = useState<History<DesignDoc>>(() => createHistory(initial));
  const doc = history.present;
  const [pageIndex, setPageIndex] = useState(0);
  const page = doc.pages[Math.min(pageIndex, doc.pages.length - 1)];
  const [selected, setSelected] = useState<string[]>([]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("add");
  const [zoom, setZoom] = useState<number | null>(null); // null = fit to the available space
  const [fit, setFit] = useState(0.4);
  const [fontsVersion, setFontsVersion] = useState(0);
  const [kit, setKit] = useState(brandKit);
  const [versions, setVersions] = useState(initialVersions);
  const [save, setSave] = useState<"saved" | "saving" | "unsaved" | "error" | "conflict">("saved");
  const [settingCard, startSettingCard] = useTransition();
  const [error, setError] = useState<string>();
  const [restoring, setRestoring] = useState<string | null>(null);
  const [applying, startApplying] = useTransition();
  const viewport = useRef<HTMLDivElement>(null);
  const clipboard = useRef<DesignElement[]>([]);
  const effectiveZoom = zoom ?? fit;

  // ─── Document changes (all go through history) ───────────────────

  const change = useCallback((next: (d: DesignDoc) => DesignDoc) => setHistory((h) => commit(h, next(h.present))), []);
  const changePage = useCallback(
    (fn: (p: Design) => Design) => change((d) => ({ ...d, pages: d.pages.map((p, i) => (i === Math.min(pageIndex, d.pages.length - 1) ? fn(p) : p)) })),
    [change, pageIndex],
  );
  const patchElements = useCallback(
    (patches: Patch[]) => {
      const byId = new Map(patches.map((p) => [p.id, p.patch]));
      changePage((p) => ({ ...p, elements: p.elements.map((el) => (byId.has(el.id) ? ({ ...el, ...byId.get(el.id) } as DesignElement) : el)) }));
    },
    [changePage],
  );

  // Selecting one element of a group selects the whole group.
  const select = useCallback(
    (ids: string[], additive: boolean) => {
      const groups = new Set(page.elements.filter((el) => ids.includes(el.id) && el.groupId).map((el) => el.groupId));
      const expanded = page.elements.filter((el) => ids.includes(el.id) || (el.groupId && groups.has(el.groupId))).map((el) => el.id);
      setSelected((cur) => (additive ? [...new Set([...cur.filter((id) => !expanded.includes(id) || !ids.includes(id)), ...expanded])] : expanded));
    },
    [page.elements],
  );

  const selectedEls = page.elements.filter((el) => selected.includes(el.id));
  const unlockedSelected = selectedEls.filter((el) => !el.locked);

  const add = (el: NewElement) => {
    const id = newId();
    const full = { rotation: 0, opacity: 1, locked: false, groupId: null, enter: "none", enterDelay: 0, loop: "none", x: (page.width - el.width) / 2, y: (page.height - el.height) / 2, ...el, id } as DesignElement;
    changePage((p) => ({ ...p, elements: [...p.elements, full] }));
    setSelected([id]);
  };
  const remove = () => {
    const ids = new Set(unlockedSelected.map((el) => el.id));
    if (!ids.size) return;
    changePage((p) => ({ ...p, elements: p.elements.filter((el) => !ids.has(el.id)) }));
    setSelected([]);
  };
  const paste = (els: DesignElement[], offset = 24) => {
    if (!els.length) return;
    const groupMap = new Map<string, string>();
    const copies = els.map((el) => {
      const groupId = el.groupId ? (groupMap.get(el.groupId) ?? groupMap.set(el.groupId, newId()).get(el.groupId)!) : null;
      return { ...el, id: newId(), x: el.x + offset, y: el.y + offset, locked: false, groupId };
    });
    changePage((p) => ({ ...p, elements: [...p.elements, ...copies].slice(0, 80) }));
    setSelected(copies.map((c) => c.id));
  };
  const group = () => {
    if (selectedEls.length < 2) return;
    const groupId = newId();
    patchElements(selectedEls.map((el) => ({ id: el.id, patch: { groupId } })));
  };
  const ungroup = () => patchElements(selectedEls.map((el) => ({ id: el.id, patch: { groupId: null } })));
  const toggleLock = (ids: string[]) => {
    const lock = !page.elements.filter((el) => ids.includes(el.id)).every((el) => el.locked);
    patchElements(ids.map((id) => ({ id, patch: { locked: lock } })));
  };
  const moveLayer = (id: string, by: 1 | -1) =>
    changePage((p) => {
      const i = p.elements.findIndex((el) => el.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= p.elements.length) return p;
      const elements = [...p.elements];
      [elements[i], elements[j]] = [elements[j], elements[i]];
      return { ...p, elements };
    });
  const nudge = (dx: number, dy: number) => patchElements(unlockedSelected.map((el) => ({ id: el.id, patch: { x: el.x + dx, y: el.y + dy } })));

  // ─── Pages ───────────────────────────────────────────────────────

  const pageOps = {
    add: () => {
      if (doc.pages.length >= MAX_PAGES) return;
      change((d) => ({ ...d, pages: [...d.pages.slice(0, pageIndex + 1), { ...page, elements: [] }, ...d.pages.slice(pageIndex + 1)] }));
      setPageIndex(pageIndex + 1);
      setSelected([]);
    },
    duplicate: () => {
      if (doc.pages.length >= MAX_PAGES) return;
      const copy = { ...page, elements: page.elements.map((el) => ({ ...el, id: newId() })) };
      change((d) => ({ ...d, pages: [...d.pages.slice(0, pageIndex + 1), copy, ...d.pages.slice(pageIndex + 1)] }));
      setPageIndex(pageIndex + 1);
    },
    remove: () => {
      if (doc.pages.length === 1 || !confirm(t("confirmDeletePage", { n: pageIndex + 1 }))) return;
      change((d) => ({ ...d, pages: d.pages.filter((_, i) => i !== pageIndex) }));
      setPageIndex(Math.max(0, pageIndex - 1));
      setSelected([]);
    },
    move: (by: 1 | -1) => {
      const j = pageIndex + by;
      if (j < 0 || j >= doc.pages.length) return;
      change((d) => {
        const pages = [...d.pages];
        [pages[pageIndex], pages[j]] = [pages[j], pages[pageIndex]];
        return { ...d, pages };
      });
      setPageIndex(j);
    },
  };

  // ─── Autosave ────────────────────────────────────────────────────

  const savedDoc = useRef(initial);
  const latest = useRef(doc);
  const inFlight = useRef<Promise<void> | null>(null);
  const savedRevision = useRef(revision);
  const conflicted = useRef(false);
  useEffect(() => {
    latest.current = doc;
  }, [doc]);

  const flush = useCallback(async (): Promise<void> => {
    if (inFlight.current) await inFlight.current;
    const target = latest.current;
    if (target === savedDoc.current || conflicted.current) return;
    setSave("saving");
    inFlight.current = (async () => {
      const res = await saveDesign(eventId, designId, target, savedRevision.current);
      if (res.ok) {
        savedDoc.current = target;
        savedRevision.current = res.data.revision;
        setVersions(res.data.versions);
        setSave(latest.current === target ? "saved" : "unsaved");
        setError(undefined);
      } else if (res.error === "conflict") {
        conflicted.current = true; // stop saving over the newer copy until the host reloads
        setSave("conflict");
      } else {
        setSave("error");
        setError(errorText(res.error));
      }
    })();
    await inFlight.current;
    inFlight.current = null;
  }, [designId, errorText, eventId]);

  useEffect(() => {
    if (doc === savedDoc.current || save === "conflict") return;
    setSave((s) => (s === "saving" ? s : "unsaved"));
    const timer = setTimeout(() => void flush(), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [doc, flush, save]);

  useEffect(() => {
    if (save === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);

  const go = async (href: string) => {
    await flush();
    router.push(href);
  };

  // ─── Fonts, zoom ─────────────────────────────────────────────────

  const fontKey = fontsUsed(page).join("|");
  useEffect(() => {
    let live = true;
    Promise.all(fontKey.split("|").flatMap((f) => [document.fonts.load(`400 32px '${f}'`), document.fonts.load(`700 32px '${f}'`)]))
      .catch(() => {})
      .then(() => live && setFontsVersion((v) => v + 1));
    return () => {
      live = false;
    };
  }, [fontKey]);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => setFit(Math.max(0.1, Math.min((el.clientWidth - 24) / page.width, (window.innerHeight * 0.72) / page.height)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [page.width, page.height]);

  const setZoomClamped = useCallback((z: number) => setZoom(Math.min(3, Math.max(0.1, z))), []);

  // ─── Keyboard shortcuts ──────────────────────────────────────────

  const handlers = useRef<(e: KeyboardEvent) => void>(() => {});
  // Re-bound after every render so shortcuts see the current selection and page.
  useEffect(() => {
    handlers.current = (e: KeyboardEvent) => {
    if (isTyping(e.target)) return;
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();
    const run = (fn: () => void) => {
      e.preventDefault();
      fn();
    };
    if (mod && k === "z") return run(() => setHistory((h) => (e.shiftKey ? redo(h) : undo(h))));
    if (mod && k === "y") return run(() => setHistory(redo));
    if (mod && k === "d") return run(() => paste(selectedEls));
    if (mod && k === "c") return void (clipboard.current = selectedEls);
    if (mod && k === "v") return run(() => paste(clipboard.current));
    if (mod && k === "g") return run(e.shiftKey ? ungroup : group);
    if (mod && k === "l") return run(() => toggleLock(selected));
    if (mod && k === "a") return run(() => setSelected(page.elements.filter((el) => !el.locked).map((el) => el.id)));
    if (mod && k === "0") return run(() => setZoom(null));
    if (k === "delete" || k === "backspace") return run(remove);
    if (k === "escape") return run(() => setSelected([]));
    if (k === "+" || k === "=") return run(() => setZoomClamped(effectiveZoom * 1.2));
    if (k === "-") return run(() => setZoomClamped(effectiveZoom / 1.2));
    const step = e.shiftKey ? 10 : 1;
    const arrows: Record<string, [number, number]> = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] };
    if (arrows[k] && unlockedSelected.length) return run(() => nudge(...arrows[k]));
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => handlers.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ─── Server helpers ──────────────────────────────────────────────

  async function upload(file: File): Promise<string | undefined> {
    setError(undefined);
    const res = await createUpload(eventId, { kind: "image", contentType: file.type, size: file.size });
    if (!res.ok) return void setError(errorText(Object.values(res.fieldErrors ?? {})[0] ?? res.error));
    const put = await fetch(res.data.uploadUrl, { method: "PUT", body: file, headers: { "content-type": file.type } });
    if (!put.ok) return void setError(errorText("uploadFailed"));
    return res.data.url;
  }
  const removeBg = bgRemoval
    ? async (src: string) => {
        const res = await removeBackground(eventId, src);
        if (!res.ok) return void setError(errorText(res.error));
        return res.data.url;
      }
    : null;

  const single = selectedEls.length === 1 ? selectedEls[0] : null;
  const patchOne = (patch: Partial<DesignElement>) => single && patchElements([{ id: single.id, patch }]);
  const formatLabel = (f: FormatKey) => t(`formats.${f}`);
  const pngHref = `/api/events/${eventId}/design/png?d=${designId}&page=${pageIndex}`;
  const pdfHref = `/api/events/${eventId}/design/pdf?d=${designId}`;
  // Downloads render the saved design, so save pending edits first.
  const download = async (e: React.MouseEvent, href: string) => {
    if (save === "saved") return;
    e.preventDefault();
    await flush();
    const a = document.createElement("a");
    a.href = href;
    a.download = "";
    a.click();
  };
  const saveText = { saved: t("saved"), saving: t("saving"), unsaved: t("unsaved"), error: t("saveFailed"), conflict: t("saveFailed") }[save];

  return (
    <div className="grid gap-3">
      <link rel="stylesheet" href={fontsCssUrl()} precedence="default" />

      {/* Design and format bar */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">
          <span className="sr-only">{t("design")}</span>
          <Select value={designId} onChange={(e) => void go(`/dashboard/events/${eventId}/design?d=${e.target.value}`)} className="h-9 w-auto max-w-64">
            {designs.map((d) => (
              <option key={d.id} value={d.id}>
                {formatLabel(d.format)}
                {d.name ? ` · ${d.name}` : ""}
              </option>
            ))}
          </Select>
        </label>
        <Link href={`/dashboard/events/${eventId}/design?new=1`} className={buttonVariants({ variant: "outline", size: "lg" })} onClick={(e) => { e.preventDefault(); void go(`/dashboard/events/${eventId}/design?new=1`); }}>
          <Plus aria-hidden /> {t("newDesign")}
        </Link>
        <Select
          aria-label={t("adaptTo")}
          value=""
          onChange={async (e) => {
            const f = e.target.value;
            if (!f) return;
            await flush();
            const res = await adaptDesign(eventId, designId, f);
            if (res && !res.ok) setError(errorText(res.error));
          }}
          className="h-9 w-auto"
        >
          <option value="">{t("adaptTo")}</option>
          {FORMAT_KEYS.filter((f) => f !== format).map((f) => (
            <option key={f} value={f}>
              {formatLabel(f)}
            </option>
          ))}
        </Select>
        {format === "card" &&
          (isCard ? (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary/10 px-3 text-sm font-medium text-primary">
              <Check aria-hidden className="size-4" /> {t("isCard")}
            </span>
          ) : (
            <Button
              variant="outline"
              size="lg"
              disabled={settingCard}
              onClick={() =>
                startSettingCard(async () => {
                  await flush();
                  const res = await setCardDesign(eventId, designId);
                  if (!res.ok) return setError(errorText(res.error));
                  router.refresh();
                })
              }
            >
              <Check aria-hidden /> {t("useAsCard")}
            </Button>
          ))}
        <span className="flex-1" />
        <AnimationPreview page={page} data={data} />
        <a href={pngHref} download className={buttonVariants({ variant: "secondary", size: "lg" })} onClick={(e) => void download(e, pngHref)}>
          <Download aria-hidden /> {t("downloadPngPage", { n: pageIndex + 1 })}
        </a>
        <a href={pdfHref} download className={buttonVariants({ variant: "secondary", size: "lg" })} onClick={(e) => void download(e, pdfHref)}>
          <Download aria-hidden /> {t("downloadPdf")}
        </a>
        <Button variant="ghost" size="icon-lg" aria-label={t("deleteDesign")} onClick={async () => { if (confirm(t("confirmDeleteDesign"))) await deleteDesign(eventId, designId); }}>
          <Trash2 aria-hidden />
        </Button>
      </div>

      {/* Edit toolbar */}
      <div role="toolbar" aria-label={t("toolbar")} className="flex flex-wrap items-center gap-1 rounded-lg border bg-card p-1">
        <Button variant="ghost" size="icon-lg" aria-label={t("undo")} title={`${t("undo")} (Ctrl+Z)`} disabled={!history.past.length} onClick={() => setHistory(undo)}><Undo2 aria-hidden /></Button>
        <Button variant="ghost" size="icon-lg" aria-label={t("redo")} title={`${t("redo")} (Ctrl+Shift+Z)`} disabled={!history.future.length} onClick={() => setHistory(redo)}><Redo2 aria-hidden /></Button>
        <span className="mx-1 h-6 w-px bg-border" />
        <Button variant="ghost" size="icon-lg" aria-label={t("duplicate")} title={`${t("duplicate")} (Ctrl+D)`} disabled={!selectedEls.length} onClick={() => paste(selectedEls)}><Copy aria-hidden /></Button>
        <Button variant="ghost" size="icon-lg" aria-label={t("group")} title={`${t("group")} (Ctrl+G)`} disabled={selectedEls.length < 2} onClick={group}><GroupIcon aria-hidden /></Button>
        <Button variant="ghost" size="icon-lg" aria-label={t("ungroup")} title={`${t("ungroup")} (Ctrl+Shift+G)`} disabled={!selectedEls.some((el) => el.groupId)} onClick={ungroup}><Ungroup aria-hidden /></Button>
        <Button variant="ghost" size="icon-lg" aria-label={t("lockToggle")} title={`${t("lockToggle")} (Ctrl+L)`} aria-pressed={!!selectedEls.length && selectedEls.every((el) => el.locked)} disabled={!selectedEls.length} onClick={() => toggleLock(selected)}><Lock aria-hidden /></Button>
        <Button variant="ghost" size="icon-lg" aria-label={t("delete")} title={`${t("delete")} (Del)`} disabled={!unlockedSelected.length} onClick={remove}><Trash2 aria-hidden /></Button>
        <span className="mx-1 h-6 w-px bg-border" />
        <Button variant="ghost" size="icon-lg" aria-label={t("zoomOut")} onClick={() => setZoomClamped(effectiveZoom / 1.2)}><ZoomOut aria-hidden /></Button>
        <button type="button" className="min-w-14 rounded px-1 text-sm tabular-nums hover:bg-muted" onClick={() => setZoom(null)} title={t("zoomFit")}>
          {Math.round(effectiveZoom * 100)}%
        </button>
        <Button variant="ghost" size="icon-lg" aria-label={t("zoomIn")} onClick={() => setZoomClamped(effectiveZoom * 1.2)}><ZoomIn aria-hidden /></Button>
        <Button variant="ghost" size="icon-lg" aria-label={t("zoomFit")} onClick={() => setZoom(null)}><Maximize aria-hidden /></Button>
        <span className="flex-1" />
        <span aria-live="polite" className={cn("px-2 text-sm", save === "error" ? "text-destructive" : "text-muted-foreground")}>{saveText}</span>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {save === "conflict" && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
          <p className="flex-1 text-destructive">{errorText("conflict")}</p>
          <Button size="sm" onClick={() => location.reload()}>
            {t("reload")}
          </Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_18rem]">
        {/* Left: tools */}
        <aside className="order-3 grid content-start gap-4 lg:order-1">
          <div role="tablist" aria-label={t("tools")} className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1 text-xs">
            {TABS.map((k) => (
              <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("rounded-md px-1 py-1.5 font-medium", tab === k && "bg-background shadow-sm")}>
                {t(`tabs.${k}`)}
              </button>
            ))}
          </div>
          <div role="tabpanel">
            {tab === "add" && <AddPanel page={page} monogram={kit.monogram} canUpload={canUpload} upload={upload} onAdd={add} />}
            {tab === "layers" && <LayersPanel page={page} selected={selected} onSelect={select} onToggleLock={(id) => toggleLock([id])} onMove={moveLayer} />}
            {tab === "brand" && (
              <BrandPanel
                kit={kit}
                onChange={setKit}
                applying={applying}
                onApply={() =>
                  startApplying(async () => {
                    const res = await saveBrandKit(eventId, kit, designId);
                    if (!res.ok) return setError(errorText(res.error));
                    change((d) => applyBrandKit(d, kit));
                  })
                }
              />
            )}
            {tab === "history" && (
              <VersionsPanel
                versions={versions}
                restoring={restoring}
                onRestore={async (id) => {
                  setRestoring(id);
                  const res = await getVersion(eventId, designId, id);
                  setRestoring(null);
                  if (!res.ok) return setError(errorText(res.error));
                  change(() => res.data.doc);
                  setPageIndex(0);
                  setSelected([]);
                }}
              />
            )}
          </div>
        </aside>

        {/* Centre: canvas + pages */}
        <div className="order-1 grid min-w-0 content-start gap-3 lg:order-2">
          <div ref={viewport} className="max-h-[78dvh] overflow-auto rounded-lg bg-muted/60 p-3 [touch-action:pan-x_pan-y]">
            <div className="mx-auto w-fit shadow-md ring-1 ring-border" aria-label={t("canvasLabel", { n: pageIndex + 1 })} role="img">
              <DesignCanvas page={page} data={data} zoom={effectiveZoom} selected={selected} fontsVersion={fontsVersion} onSelect={select} onChange={patchElements} onPinch={(f) => setZoomClamped(effectiveZoom * f)} />
            </div>
          </div>
          <PagesStrip
            pages={doc.pages}
            current={pageIndex}
            data={data}
            onSelect={(i) => {
              setPageIndex(i);
              setSelected([]);
            }}
            onAdd={pageOps.add}
            onDuplicate={pageOps.duplicate}
            onDelete={pageOps.remove}
            onMove={pageOps.move}
          />
          <p className="text-xs text-muted-foreground">{t("shortcutsHint")}</p>
        </div>

        {/* Right: properties of the selection, or of the page */}
        <aside className="order-2 grid content-start gap-5 lg:order-3 lg:col-span-2 xl:col-span-1" aria-label={t("properties")}>
          {single ? (
            <>
              {single.type === "text" && <TextPanel key={single.id} el={single} onChange={patchOne} />}
              {single.type === "image" && <ImagePanel key={single.id} el={single} canUpload={canUpload} upload={upload} removeBg={removeBg} onChange={patchOne} />}
              {single.type === "shape" && <ShapePanel key={single.id} el={single} onChange={patchOne} />}
              <CommonPanel el={single} onChange={patchOne} />
            </>
          ) : selectedEls.length > 1 ? (
            <p className="text-sm text-muted-foreground">{t("multiSelected", { count: selectedEls.length })}</p>
          ) : (
            <>
              <PaletteEditor palette={page.palette} onChange={(palette) => changePage((p) => ({ ...p, palette }))} />
              <BackgroundPanel page={page} canUpload={canUpload} upload={upload} onChange={(background) => changePage((p) => ({ ...p, background }))} />
              <EffectPanel
                page={page}
                onChange={(effect) => changePage((p) => ({ ...p, effect }))}
                onEntrance={pageIndex === 0 ? (entrance) => changePage((p) => ({ ...p, entrance })) : undefined}
              />
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
