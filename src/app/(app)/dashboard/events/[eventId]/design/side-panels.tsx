"use client";

import { ArrowDown, ArrowUp, Circle, Copy, Heading, ImagePlus, Lock, LockOpen, Minus, Plus, Square, Trash2, Type } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { DesignThumb } from "@/components/design-thumb";
import { Field } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { BrandKit } from "@/lib/design/brand";
import { fillText, usedPlaceholders, type PlaceholderData } from "@/lib/design/render-html";
import { MAX_PAGES, type Design, type DesignElement } from "@/lib/design/schema";
import { STICKERS } from "@/lib/design/stickers";
import { cn } from "@/lib/utils";
import { FontSelect, PaletteEditor, type Upload } from "./panels";

// Omit per member of the union (plain Omit would keep only the keys all element types share).
type Fresh<T> = T extends unknown
  ? Omit<T, "id" | "x" | "y" | "rotation" | "opacity" | "locked" | "groupId" | "enter" | "enterDelay" | "loop"> & Partial<Pick<DesignElement, "x" | "y">>
  : never;
/** An element the Add panel creates; the editor gives it an id and centres it. */
export type NewElement = Fresh<DesignElement>;

// A text is listed by what it shows (event details filled in), never by its raw tokens.
const label = (el: DesignElement, t: (k: string, v?: Record<string, string>) => string, data: PlaceholderData) =>
  el.name || (el.type === "text" ? (fillText(el.text, data) ?? t("hiddenLayer", { detail: t(`placeholder.${usedPlaceholders(el.text)[0]}`) })).replace(/\s+/g, " ").trim().slice(0, 28) || t("text") : el.type === "image" ? (el.src.includes("/templates/") ? t("sticker") : t("image")) : t(`shapes.${el.shape}`));

/** Top layer first. Click (shift-click to add) to select; lock and reorder per layer. */
export function LayersPanel({
  page,
  data,
  selected,
  onSelect,
  onToggleLock,
  onMove,
}: {
  page: Design;
  data: PlaceholderData;
  selected: string[];
  onSelect: (ids: string[], additive: boolean) => void;
  onToggleLock: (id: string) => void;
  onMove: (id: string, by: 1 | -1) => void;
}) {
  const t = useTranslations("design");
  const layers = [...page.elements].reverse();
  return (
    <section className="grid gap-2" aria-labelledby="layers-title">
      <h2 id="layers-title" className="text-base font-semibold">{t("layers")}</h2>
      {layers.length === 0 && <p className="text-sm text-muted-foreground">{t("noLayers")}</p>}
      <ol className="grid max-h-72 grid-cols-[minmax(0,1fr)] gap-0.5 overflow-y-auto xl:max-h-none">
        {layers.map((el, i) => {
          const on = selected.includes(el.id);
          return (
            <li key={el.id} className={cn("flex items-center gap-1 rounded-md pl-2 text-base", on ? "bg-primary/10" : "hover:bg-muted")}>
              <button type="button" className="min-w-0 flex-1 truncate py-1.5 text-left" aria-pressed={on} onClick={(e) => onSelect([el.id], e.shiftKey)}>
                {el.groupId && <span className="mr-1 text-muted-foreground" aria-label={t("grouped")}>⧉</span>}
                {label(el, t, data)}
              </button>
              <Button variant="ghost" size="icon-sm" aria-label={`${el.locked ? t("unlock") : t("lock")}: ${label(el, t, data)}`} aria-pressed={el.locked} onClick={() => onToggleLock(el.id)}>
                {el.locked ? <Lock aria-hidden /> : <LockOpen aria-hidden className="opacity-40" />}
              </Button>
              <Button variant="ghost" size="icon-sm" disabled={i === 0} aria-label={`${t("bringForward")}: ${label(el, t, data)}`} onClick={() => onMove(el.id, 1)}>
                <ArrowUp aria-hidden />
              </Button>
              <Button variant="ghost" size="icon-sm" disabled={i === layers.length - 1} aria-label={`${t("sendBackward")}: ${label(el, t, data)}`} onClick={() => onMove(el.id, -1)}>
                <ArrowDown aria-hidden />
              </Button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function AddPanel({ page, monogram, canUpload, upload, onAdd }: { page: Design; monogram: { text: string; font: BrandKit["monogram"]["font"] }; canUpload: boolean; upload: Upload; onAdd: (el: NewElement) => void }) {
  const t = useTranslations("design");
  const [busy, setBusy] = useState(false);
  const w = page.width;
  const text = (role: "heading" | "body") =>
    onAdd({
      type: "text",
      role,
      text: t(role === "heading" ? "newHeading" : "newText"),
      font: role === "heading" ? "Playfair Display" : "Lora",
      size: role === "heading" ? Math.round(w / 12) : Math.round(w / 27),
      width: w * 0.7,
      height: role === "heading" ? w / 7 : w / 12,
      color: "text",
      bold: false,
      italic: false,
      uppercase: false,
      align: "center",
      lineHeight: 1.25,
      letterSpacing: 0,
    });
  const shape = (s: "rect" | "ellipse" | "line") =>
    onAdd({
      type: "shape",
      shape: s,
      width: s === "line" ? w * 0.5 : w / 4,
      height: s === "line" ? 3 : w / 4,
      fill: s === "line" ? null : "secondary",
      stroke: s === "line" ? "primary" : null,
      strokeWidth: 0,
      radius: 0,
    });
  const image = (src: string, width: number, height: number) => onAdd({ type: "image", src, width, height, fit: "contain", radius: 0 });

  return (
    <section className="grid gap-3" aria-labelledby="add-title">
      <h2 id="add-title" className="text-base font-semibold">{t("add")}</h2>
      <div className="grid grid-cols-2 gap-1.5">
        <Button variant="outline" size="lg" onClick={() => text("heading")}><Heading aria-hidden /> {t("heading")}</Button>
        <Button variant="outline" size="lg" onClick={() => text("body")}><Type aria-hidden /> {t("text")}</Button>
        <Button
          variant="outline"
          size="lg"
          disabled={!monogram.text}
          title={monogram.text ? undefined : t("monogramHint")}
          onClick={() => onAdd({ type: "text", role: "monogram", text: monogram.text, font: monogram.font, size: Math.round(w / 9), width: w / 3, height: w / 6, color: "primary", bold: false, italic: false, uppercase: false, align: "center", lineHeight: 1, letterSpacing: 0 })}
        >
          {t("monogram")}
        </Button>
        <Button variant="outline" size="lg" onClick={() => shape("rect")}><Square aria-hidden /> {t("shapes.rect")}</Button>
        <Button variant="outline" size="lg" onClick={() => shape("ellipse")}><Circle aria-hidden /> {t("shapes.ellipse")}</Button>
        <Button variant="outline" size="lg" onClick={() => shape("line")}><Minus aria-hidden /> {t("shapes.line")}</Button>
      </div>
      {canUpload && (
        <label className={cn(buttonVariants({ variant: "outline", size: "lg" }), "cursor-pointer", busy && "pointer-events-none opacity-50")}>
          <ImagePlus aria-hidden /> {busy ? t("uploading") : t("addImage")}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setBusy(true);
              const src = await upload(file);
              setBusy(false);
              if (src) image(src, w / 2, w / 2);
            }}
          />
        </label>
      )}
      <p className="text-sm font-medium text-muted-foreground">{t("stickers")}</p>
      <div className="grid grid-cols-4 gap-1.5">
        {STICKERS.map(([src, sw, sh]) => (
          <button key={src} type="button" onClick={() => image(src, (sw * w) / 1080, (sh * w) / 1080)} className="grid aspect-square place-items-center rounded-md border p-1.5 hover:bg-muted" aria-label={`${t("sticker")}: ${src.split("/").pop()!.replace(/^sticker-|\.svg$/g, "")}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- tiny bundled SVG */}
            <img src={src} alt="" className="max-h-full" />
          </button>
        ))}
      </div>
    </section>
  );
}

export function PagesStrip({
  pages,
  current,
  data,
  onSelect,
  onAdd,
  onDuplicate,
  onDelete,
  onMove,
}: {
  pages: Design[];
  current: number;
  data: PlaceholderData;
  onSelect: (i: number) => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMove: (by: 1 | -1) => void;
}) {
  const t = useTranslations("design");
  return (
    <section className="grid shrink-0 gap-1" aria-labelledby="pages-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="pages-title" className="text-base font-semibold">{t("pages")}</h2>
        <div className="flex gap-0.5">
          <Button variant="ghost" size="icon-sm" disabled={pages.length >= MAX_PAGES} aria-label={t("addPage")} onClick={onAdd}><Plus aria-hidden /></Button>
          <Button variant="ghost" size="icon-sm" disabled={pages.length >= MAX_PAGES} aria-label={t("duplicatePage")} onClick={onDuplicate}><Copy aria-hidden /></Button>
          <Button variant="ghost" size="icon-sm" disabled={current === 0} aria-label={t("movePageUp")} onClick={() => onMove(-1)}><ArrowUp aria-hidden /></Button>
          <Button variant="ghost" size="icon-sm" disabled={current === pages.length - 1} aria-label={t("movePageDown")} onClick={() => onMove(1)}><ArrowDown aria-hidden /></Button>
          <Button variant="ghost" size="icon-sm" disabled={pages.length === 1} aria-label={t("deletePage")} onClick={onDelete}><Trash2 aria-hidden /></Button>
        </div>
      </div>
      {/* One page needs no strip: the canvas keeps the room. */}
      <ol className={cn("flex gap-2 overflow-x-auto pb-1", pages.length === 1 && "hidden")}>
        {pages.map((p, i) => (
          <li key={i}>
            <button type="button" onClick={() => onSelect(i)} aria-current={i === current ? "page" : undefined} aria-label={t("pageN", { n: i + 1 })} className={cn("grid justify-items-center gap-0.5 rounded-md p-1 text-sm", i === current ? "ring-2 ring-primary" : "hover:bg-muted")}>
              <DesignThumb design={p} data={data} width={44} />
              {i + 1}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function BrandPanel({ kit, onChange, onApply, applying }: { kit: BrandKit; onChange: (k: BrandKit) => void; onApply: () => void; applying: boolean }) {
  const t = useTranslations("design");
  return (
    <section className="grid gap-4" aria-labelledby="brand-title">
      <div>
        <h2 id="brand-title" className="text-base font-semibold">{t("brandKit")}</h2>
        <p className="text-sm text-muted-foreground">{t("brandKitHint")}</p>
      </div>
      <PaletteEditor palette={kit.palette} onChange={(palette) => onChange({ ...kit, palette })} />
      <Field id="brand-heading" label={t("headingFont")}>
        <FontSelect id="brand-heading" value={kit.headingFont} onChange={(headingFont) => onChange({ ...kit, headingFont })} />
      </Field>
      <Field id="brand-body" label={t("bodyFont")}>
        <FontSelect id="brand-body" value={kit.bodyFont} onChange={(bodyFont) => onChange({ ...kit, bodyFont })} />
      </Field>
      <div className="grid grid-cols-[1fr_1fr] gap-2">
        <Field id="brand-monogram" label={t("monogram")}>
          <Input id="brand-monogram" maxLength={12} value={kit.monogram.text} onChange={(e) => onChange({ ...kit, monogram: { ...kit.monogram, text: e.target.value } })} className="h-10" />
        </Field>
        <Field id="brand-monogram-font" label={t("monogramFont")}>
          <FontSelect id="brand-monogram-font" value={kit.monogram.font} onChange={(font) => onChange({ ...kit, monogram: { ...kit.monogram, font } })} />
        </Field>
      </div>
      <Button size="lg" disabled={applying} onClick={onApply}>{applying ? t("applying") : t("applyBrandKit")}</Button>
    </section>
  );
}

export function VersionsPanel({ versions, onRestore, restoring }: { versions: { id: string; at: string }[]; onRestore: (id: string) => void; restoring: string | null }) {
  const t = useTranslations("design");
  const format = useFormatter();
  return (
    <section className="grid gap-2" aria-labelledby="versions-title">
      <h2 id="versions-title" className="text-base font-semibold">{t("versions")}</h2>
      <p className="text-sm text-muted-foreground">{t("versionsHint")}</p>
      {versions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noVersions")}</p>
      ) : (
        <ol className="grid max-h-72 gap-1 overflow-y-auto text-base">
          {versions.map((v, i) => (
            <li key={v.id} className="flex items-center justify-between gap-2 border-t pt-1">
              <span>
                {format.dateTime(new Date(v.at), { dateStyle: "medium", timeStyle: "short" })}
                {i === 0 && <span className="text-muted-foreground"> · {t("latest")}</span>}
              </span>
              <Button variant="ghost" size="sm" disabled={restoring !== null} onClick={() => onRestore(v.id)}>
                {restoring === v.id ? t("restoring") : t("restore")}
              </Button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
