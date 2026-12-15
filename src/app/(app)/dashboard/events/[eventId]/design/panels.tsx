"use client";

import { AlignCenter, AlignLeft, AlignRight, Bold, CalendarCheck, Eraser, ImageUp, Italic, CaseUpper, PencilLine, Play, Plus, RotateCcw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { FitText } from "@/components/fit-text";
import { Field, Select, Textarea, useErrorText } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ANIMATION_CSS, designToHtml, fillText, PLACEHOLDERS, usedPlaceholders, type PlaceholderData } from "@/lib/design/render-html";
import {
  ENTER_ANIMATIONS,
  FONTS,
  hasAnimation,
  LOOP_ANIMATIONS,
  ENTRANCES,
  PAGE_EFFECTS,
  PALETTE_KEYS,
  PALETTES,
  type Design,
  type DesignElement,
  type FontFamily,
  type Palette,
  type TextElement,
} from "@/lib/design/schema";
import { cn } from "@/lib/utils";

// Property panels for the selected element, the page palette and background. Every change goes through onChange.

type Image = Extract<DesignElement, { type: "image" }>;
type Shape = Extract<DesignElement, { type: "shape" }>;
export type Upload = (file: File) => Promise<string | undefined>;

const FONT_GROUPS = ["latin", "sinhala", "tamil"] as const;

export function FontSelect({ id, value, onChange }: { id: string; value: FontFamily; onChange: (f: FontFamily) => void }) {
  const t = useTranslations("design");
  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value as FontFamily)}>
      {FONT_GROUPS.map((group) => (
        <optgroup key={group} label={t(`fontGroups.${group}`)}>
          {(Object.keys(FONTS) as FontFamily[])
            .filter((f) => FONTS[f].script === group)
            .map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
        </optgroup>
      ))}
    </Select>
  );
}

/** Palette colour (recolours with the palette) or a fixed colour; `allowNone` for optional fills/strokes. */
function ColorPicker({ label, value, onChange, allowNone }: { label: string; value: string | null; onChange: (c: string | null) => void; allowNone?: boolean }) {
  const t = useTranslations("design");
  const isPalette = value !== null && (PALETTE_KEYS as readonly string[]).includes(value);
  return (
    <div className="grid gap-1.5" role="group" aria-label={label}>
      <p className="text-base font-medium">{label}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {allowNone && (
          <button type="button" onClick={() => onChange(null)} aria-pressed={value === null} className={cn("rounded-md border px-2 py-1 text-sm", value === null && "ring-2 ring-ring")}>
            {t("none")}
          </button>
        )}
        {PALETTE_KEYS.map((k) => (
          <button key={k} type="button" onClick={() => onChange(k)} aria-pressed={value === k} className={cn("rounded-md border px-2 py-1 text-sm", value === k && "ring-2 ring-ring")}>
            {t(`paletteColors.${k}`)}
          </button>
        ))}
        <label className="flex items-center gap-1.5 text-sm">
          {/* Until a custom colour is picked, a rainbow swatch (not a misleading black one) invites picking one. */}
          <span
            className={cn("relative size-8 overflow-hidden rounded-md border", value && !isPalette && "ring-2 ring-ring")}
            style={{ background: value && !isPalette ? value : "conic-gradient(#e5484d, #f5d90a, #30a46c, #0091ff, #8e4ec6, #e5484d)" }}
          >
            <input
              type="color"
              value={value && !isPalette ? value : "#B69658"}
              onChange={(e) => onChange(e.target.value.toUpperCase())}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </span>
          {t("customColor")}
        </label>
      </div>
    </div>
  );
}

function NumberField({ id, label, value, min, max, step = 1, onChange }: { id: string; label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void }) {
  return (
    <Field id={id} label={label}>
      <div className="flex items-center gap-2">
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1" aria-label={label} />
        <Input id={id} type="number" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))} className="h-9 w-20" />
      </div>
    </Field>
  );
}

export function PaletteEditor({ palette, onChange }: { palette: Palette; onChange: (p: Palette) => void }) {
  const t = useTranslations("design");
  return (
    <section className="grid gap-3">
      <h2 className="text-base font-semibold">{t("palette")}</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("presets")}>
        {Object.entries(PALETTES).map(([name, preset]) => (
          <button key={name} type="button" aria-label={t(`paletteNames.${name}`)} title={t(`paletteNames.${name}`)} onClick={() => onChange(preset)} className="flex items-stretch overflow-hidden rounded-md border hover:ring-2 hover:ring-ring">
            {PALETTE_KEYS.map((k) => (
              <span key={k} className="min-h-5 w-5" style={{ background: preset[k] }} />
            ))}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {PALETTE_KEYS.map((k) => (
          <label key={k} className="grid min-w-0 justify-items-center gap-1 text-sm">
            <input type="color" value={palette[k]} onChange={(e) => onChange({ ...palette, [k]: e.target.value.toUpperCase() })} className="h-9 w-full cursor-pointer rounded-md border" />
            {t(`paletteColors.${k}`)}
          </label>
        ))}
      </div>
    </section>
  );
}

export type Detail = (typeof PLACEHOLDERS)[number];

/**
 * Event details a page uses that the event doesn't have yet. Their lines are hidden on the card (never shown
 * as raw tokens); each gets a button that goes to where the detail is entered.
 */
export function MissingDetails({ missing, onAdd }: { missing: Detail[]; onAdd: (key: Detail) => void }) {
  const t = useTranslations("design");
  if (!missing.length) return null;
  return (
    <section className="grid gap-2 rounded-xl border border-dashed border-brass/50 bg-paper p-3">
      <h2 className="text-base font-semibold">{t("missingTitle")}</h2>
      <p className="text-sm text-muted-foreground">{t("missingHint")}</p>
      <div className="flex flex-wrap gap-1.5">
        {missing.map((key) => (
          <Button key={key} variant="outline" size="sm" onClick={() => onAdd(key)}>
            <Plus aria-hidden /> {t(`addDetail.${key}`)}
          </Button>
        ))}
      </div>
    </section>
  );
}

export function TextPanel({ el, data, onChange, onEditDetail }: { el: TextElement; data: PlaceholderData; onChange: (patch: Partial<TextElement>) => void; onEditDetail: (key: Detail) => void }) {
  const t = useTranslations("design");
  const aligns = [
    { value: "left", icon: AlignLeft },
    { value: "center", icon: AlignCenter },
    { value: "right", icon: AlignRight },
  ] as const;
  const toggles = [
    { key: "bold", icon: Bold },
    { key: "italic", icon: Italic },
    { key: "uppercase", icon: CaseUpper },
  ] as const;
  // Event details in the text are stored as {{tokens}}; hosts never see those. They see what the line shows
  // (the resolved value) and, where their own words surround a detail, the detail by name: "[Date]".
  const details = usedPlaceholders(el.text);
  const resolved = fillText(el.text, data);
  const onlyDetails = details.length > 0 && !el.text.replace(/\{\{\s*\w+\s*\}\}/g, "").trim();
  const named = el.text.replace(/\{\{\s*(\w+)\s*\}\}/g, (token, key: string) => ((PLACEHOLDERS as readonly string[]).includes(key) ? `[${t(`placeholder.${key}`)}]` : token));
  const fromNamed = (value: string) => PLACEHOLDERS.reduce((text, key) => text.split(`[${t(`placeholder.${key}`)}]`).join(`{{${key}}}`), value);
  const empty = details.filter((key) => !data[key]);
  return (
    <section className="grid gap-4">
      {details.length > 0 && (
        <div className="grid gap-2 rounded-xl border bg-paper p-3">
          <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-semibold text-primary">
            <CalendarCheck className="size-3.5" aria-hidden /> {t("filledFromEvent")}
          </p>
          {resolved === null ? (
            <p className="text-base text-muted-foreground">{t("hiddenLine")}</p>
          ) : (
            <p className="text-base font-medium break-words whitespace-pre-wrap">{resolved.trim()}</p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {(empty.length ? empty : details.slice(0, 1)).map((key) => (
              <Button key={key} variant="outline" size="sm" onClick={() => onEditDetail(key)}>
                {empty.length ? <Plus aria-hidden /> : <PencilLine aria-hidden />} {empty.length ? t(`addDetail.${key}`) : t("editEvent")}
              </Button>
            ))}
            {resolved !== null && (
              <Button variant="ghost" size="sm" onClick={() => onChange({ text: resolved })} title={t("writeOwnHint")}>
                {t("writeOwn")}
              </Button>
            )}
          </div>
        </div>
      )}
      {!onlyDetails && (
        <Field id="el-text" label={t("content")} hint={details.length ? t("namedHint") : undefined}>
          <Textarea id="el-text" maxLength={1000} value={named} onChange={(e) => onChange({ text: fromNamed(e.target.value) })} />
        </Field>
      )}
      <div className="grid gap-1.5">
        <p className="text-sm text-muted-foreground">{t("placeholders")}</p>
        <div className="flex flex-wrap gap-1">
          {PLACEHOLDERS.map((key) => (
            <button key={key} type="button" onClick={() => onChange({ text: `${el.text}{{${key}}}` })} className="rounded border px-1.5 py-0.5 text-sm hover:bg-muted">
              {t(`placeholder.${key}`)}
            </button>
          ))}
        </div>
      </div>
      <Field id="el-font" label={t("font")}>
        <FontSelect id="el-font" value={el.font} onChange={(font) => onChange({ font })} />
      </Field>
      <Field id="el-role" label={t("role")}>
        <Select id="el-role" value={el.role ?? ""} onChange={(e) => onChange({ role: (e.target.value || undefined) as TextElement["role"] })}>
          <option value="">{t("roles.auto")}</option>
          {(["heading", "body", "monogram"] as const).map((r) => (
            <option key={r} value={r}>
              {t(`roles.${r}`)}
            </option>
          ))}
        </Select>
      </Field>
      <NumberField id="el-size" label={t("size")} value={el.size} min={6} max={400} onChange={(size) => onChange({ size })} />
      <ColorPicker label={t("color")} value={el.color} onChange={(c) => onChange({ color: c ?? "text" })} />
      <div className="flex flex-wrap gap-1">
        {aligns.map(({ value, icon: Icon }) => (
          <Button key={value} variant={el.align === value ? "secondary" : "ghost"} size="icon-lg" aria-label={t(`align.${value}`)} aria-pressed={el.align === value} onClick={() => onChange({ align: value })}>
            <Icon aria-hidden />
          </Button>
        ))}
        {toggles.map(({ key, icon: Icon }) => (
          <Button key={key} variant={el[key] ? "secondary" : "ghost"} size="icon-lg" aria-label={t(key)} aria-pressed={el[key]} onClick={() => onChange({ [key]: !el[key] })}>
            <Icon aria-hidden />
          </Button>
        ))}
      </div>
      <NumberField id="el-lh" label={t("lineHeight")} value={el.lineHeight} min={0.7} max={3} step={0.05} onChange={(lineHeight) => onChange({ lineHeight })} />
      <NumberField id="el-ls" label={t("letterSpacing")} value={el.letterSpacing} min={-10} max={50} onChange={(letterSpacing) => onChange({ letterSpacing })} />
    </section>
  );
}

export function ImagePanel({
  el,
  canUpload,
  upload,
  removeBg,
  onChange,
}: {
  el: Image;
  canUpload: boolean;
  upload: Upload;
  removeBg: ((src: string) => Promise<string | undefined>) | null;
  onChange: (patch: Partial<Image>) => void;
}) {
  const t = useTranslations("design");
  const errorText = useErrorText();
  const [busy, setBusy] = useState<"upload" | "bg" | null>(null);
  const uploaded = el.src.startsWith("https://");
  return (
    <section className="grid gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- user upload or bundled art, shown as-is */}
      <img src={el.src} alt="" className="h-24 w-full rounded-md bg-muted object-contain" />
      {canUpload ? (
        <label className={cn(buttonVariants({ variant: "outline", size: "lg" }), "cursor-pointer", busy && "pointer-events-none opacity-50")}>
          <ImageUp aria-hidden /> {busy === "upload" ? t("uploading") : t("replaceImage")}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setBusy("upload");
              const url = await upload(file);
              setBusy(null);
              if (url) onChange({ src: url });
            }}
          />
        </label>
      ) : (
        <p className="text-base text-muted-foreground">{errorText("storageUnavailable")}</p>
      )}
      {removeBg && uploaded && (
        <Button
          variant="outline"
          size="lg"
          disabled={!!busy}
          onClick={async () => {
            setBusy("bg");
            const url = await removeBg(el.src);
            setBusy(null);
            if (url) onChange({ src: url });
          }}
        >
          <Eraser aria-hidden /> {busy === "bg" ? t("removingBg") : t("removeBg")}
        </Button>
      )}
      <Field id="el-fit" label={t("fit")}>
        <Select id="el-fit" value={el.fit} onChange={(e) => onChange({ fit: e.target.value as Image["fit"] })}>
          <option value="contain">{t("fitContain")}</option>
          <option value="cover">{t("fitCover")}</option>
        </Select>
      </Field>
      <NumberField id="el-radius" label={t("radius")} value={el.radius} min={0} max={1000} onChange={(radius) => onChange({ radius })} />
    </section>
  );
}

export function ShapePanel({ el, onChange }: { el: Shape; onChange: (patch: Partial<Shape>) => void }) {
  const t = useTranslations("design");
  return (
    <section className="grid gap-4">
      <ColorPicker label={el.shape === "line" ? t("color") : t("fill")} value={el.shape === "line" ? (el.stroke ?? el.fill) : el.fill} allowNone={el.shape !== "line"} onChange={(c) => onChange(el.shape === "line" ? { stroke: c, fill: null } : { fill: c })} />
      {el.shape !== "line" && (
        <>
          <ColorPicker label={t("stroke")} value={el.stroke} allowNone onChange={(stroke) => onChange({ stroke, strokeWidth: stroke && !el.strokeWidth ? 4 : el.strokeWidth })} />
          <NumberField id="el-sw" label={t("strokeWidth")} value={el.strokeWidth} min={0} max={200} onChange={(strokeWidth) => onChange({ strokeWidth })} />
        </>
      )}
      {el.shape === "rect" && <NumberField id="el-radius" label={t("radius")} value={el.radius} min={0} max={1000} onChange={(radius) => onChange({ radius })} />}
    </section>
  );
}

/** Opacity, rotation and animation, shared by every element type. */
export function CommonPanel({ el, onChange }: { el: DesignElement; onChange: (patch: Partial<DesignElement>) => void }) {
  const t = useTranslations("design");
  return (
    <>
      <section className="grid gap-4">
        <NumberField id="el-opacity" label={t("opacity")} value={Math.round(el.opacity * 100)} min={0} max={100} onChange={(v) => onChange({ opacity: v / 100 })} />
        <NumberField id="el-rotation" label={t("rotation")} value={Math.round(el.rotation)} min={-180} max={180} onChange={(rotation) => onChange({ rotation })} />
      </section>
      <section className="grid gap-3" aria-labelledby="anim-title">
        <h2 id="anim-title" className="text-base font-semibold">
          {t("animation.title")}
        </h2>
        <Field id="el-enter" label={t("animation.enter")}>
          <Select id="el-enter" value={el.enter} onChange={(e) => onChange({ enter: e.target.value as DesignElement["enter"] })}>
            {ENTER_ANIMATIONS.map((a) => (
              <option key={a} value={a}>
                {t(`animation.enters.${a}`)}
              </option>
            ))}
          </Select>
        </Field>
        {el.enter !== "none" && (
          <NumberField id="el-delay" label={t("animation.delay")} value={el.enterDelay} min={0} max={10} step={0.1} onChange={(enterDelay) => onChange({ enterDelay })} />
        )}
        <Field id="el-loop" label={t("animation.loop")}>
          <Select id="el-loop" value={el.loop} onChange={(e) => onChange({ loop: e.target.value as DesignElement["loop"] })}>
            {LOOP_ANIMATIONS.map((a) => (
              <option key={a} value={a}>
                {t(`animation.loops.${a}`)}
              </option>
            ))}
          </Select>
        </Field>
      </section>
    </>
  );
}

/** A falling (or twinkling) effect over the whole page. */
export function EffectPanel({
  page,
  onChange,
  onEntrance,
}: {
  page: Design;
  onChange: (effect: Design["effect"]) => void;
  onEntrance?: (entrance: Design["entrance"]) => void; // first page only: it decides how the invitation opens
}) {
  const t = useTranslations("design");
  return (
    <section className="grid gap-3">
      {onEntrance && (
        <Field id="page-entrance" label={t("animation.entrance")} hint={t("animation.entranceHint")}>
          <Select id="page-entrance" value={page.entrance} onChange={(e) => onEntrance(e.target.value as Design["entrance"])}>
            {ENTRANCES.map((a) => (
              <option key={a} value={a}>
                {t(`animation.entrances.${a}`)}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field id="page-effect" label={t("animation.effect")} hint={t("animation.hint")}>
        <Select id="page-effect" value={page.effect} onChange={(e) => onChange(e.target.value as Design["effect"])}>
          {PAGE_EFFECTS.map((a) => (
            <option key={a} value={a}>
              {t(`animation.effects.${a}`)}
            </option>
          ))}
        </Select>
      </Field>
    </section>
  );
}

/** Plays the page as guests will see it (the canvas itself stays still while you edit). */
export function AnimationPreview({ page, data }: { page: Design; data: PlaceholderData }) {
  const t = useTranslations("design");
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0);
  const [scale, setScale] = useState(0.4);
  const show = () => {
    setScale(Math.min((window.innerHeight * 0.78) / page.height, (window.innerWidth * 0.9) / page.width));
    setRun((r) => r + 1);
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <Button variant="secondary" size="lg" onClick={show} disabled={!hasAnimation(page)} title={hasAnimation(page) ? undefined : t("animation.none")}>
        <Play aria-hidden /> {t("animation.preview")}
      </Button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={t("animation.preview")} className="fixed inset-0 z-50 grid place-items-center gap-4 bg-black/70 p-4" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <style>{ANIMATION_CSS}</style>
          <div className="grid justify-items-center gap-3">
            <div className="overflow-hidden rounded-md bg-white shadow-2xl" style={{ width: page.width * scale, height: page.height * scale }}>
              <div
                key={run}
                style={{ width: page.width, transform: `scale(${scale})`, transformOrigin: "0 0" }}
                // designToHtml escapes all text and only emits validated values.
                dangerouslySetInnerHTML={{ __html: designToHtml(page, data, undefined, { animate: true }) }}
              />
              <FitText watch={run} />
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setRun((r) => r + 1)}>
                <RotateCcw aria-hidden /> {t("animation.replay")}
              </Button>
              <Button variant="secondary" onClick={() => setOpen(false)} autoFocus>
                <X aria-hidden /> {t("animation.close")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function BackgroundPanel({ page, canUpload, upload, onChange }: { page: Design; canUpload: boolean; upload: Upload; onChange: (bg: Design["background"]) => void }) {
  const t = useTranslations("design");
  const bg = page.background;
  const [busy, setBusy] = useState(false);
  return (
    <section className="grid gap-3">
      <h2 className="text-base font-semibold">{t("background")}</h2>
      <ColorPicker label={t("backgroundColor")} value={bg.color} onChange={(c) => onChange({ ...bg, color: c ?? "background" })} />
      <div className="flex flex-wrap gap-2">
        {canUpload && (
          <label className={cn(buttonVariants({ variant: "outline", size: "lg" }), "cursor-pointer", busy && "pointer-events-none opacity-50")}>
            <ImageUp aria-hidden /> {busy ? t("uploading") : t("backgroundImage")}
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
                if (src) onChange({ type: "image", src, color: bg.color });
              }}
            />
          </label>
        )}
        {bg.type === "image" && (
          <Button variant="ghost" size="lg" onClick={() => onChange({ type: "color", color: bg.color })}>
            {t("removeBackgroundImage")}
          </Button>
        )}
      </div>
    </section>
  );
}
