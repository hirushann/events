"use client";

import { toast } from "@/components/toast";
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, Music, Pencil, Plus, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Checkbox, Field, FileButton, Textarea, useErrorText } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ColorField } from "@/components/color-field";
import { PAGE_STYLES, type GuestPage, type PageStyle } from "@/lib/guest-page";
import { cn } from "@/lib/utils";
import { createUpload } from "../design/actions";
import { saveGuestPage } from "./actions";

// The picker's little pictures: each style's deep colour, paper and accent (the real ones are in src/app/e/themes.css).
const STYLE_SWATCH: Record<PageStyle, [ground: string, paper: string, ink: string]> = {
  classic: ["#ffffff", "#f3f0f2", "#3b0f2b"],
  velvet: ["#3a0714", "#f7f0ea", "#f7ebe4"],
  lace: ["#6a1226", "#fbf6ee", "#fbf3ea"],
  garden: ["#5d6e58", "#f8f1ea", "#f8f2ec"],
};

/** A phone photo is far bigger than the page shows it: scale it to 1400px on its long side before it is uploaded. */
async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    return blob ?? file;
  } catch {
    return file; // a format the browser can't draw: send it as it is
  }
}

export function GuestPageEditor({
  eventId,
  slug,
  initial,
  canUpload,
  previewUrl,
}: {
  eventId: string;
  slug: string;
  initial: GuestPage;
  canUpload: boolean;
  previewUrl: string;
}) {
  const t = useTranslations("guestPage");
  const tSection = useTranslations("guest.sections");
  const errorText = useErrorText();
  const [page, setPage] = useState(initial);
  const [status, setStatus] = useState<{ saved?: boolean; error?: string }>({});
  const [saving, startSaving] = useTransition();
  const [uploading, setUploading] = useState(false);
  // Bumped after each save, so the preview beside the editor reloads with what was saved.
  const [version, setVersion] = useState(0);
  // Section whose title is being edited; the others show their title as plain text.
  const [editing, setEditing] = useState<string | null>(null);
  const setTitle = (key: string, title: string) => set({ sections: page.sections.map((x) => (x.key === key ? { ...x, title } : x)) });

  const [dirty, setDirty] = useState(false);
  const set = (patch: Partial<GuestPage>) => {
    setPage((p) => ({ ...p, ...patch }));
    setDirty(true);
    setStatus({});
  };
  const setContact = (patch: Partial<GuestPage["contact"]>) => set({ contact: { ...page.contact, ...patch } });
  const moveSection = (i: number, by: -1 | 1) => {
    const sections = [...page.sections];
    [sections[i], sections[i + by]] = [sections[i + by], sections[i]];
    set({ sections });
  };

  function save() {
    startSaving(async () => {
      const res = await saveGuestPage(eventId, page);
      if (res.ok) {
        setVersion((v) => v + 1);
        setDirty(false);
        setEditing(null);
        toast(t("saved"));
      }
      setStatus(res.ok ? { saved: true } : { error: errorText(Object.values(res.fieldErrors ?? {})[0] ?? res.error) });
    });
  }

  async function uploadPhoto(file: File, field: "storyPhoto" | "coverPhoto" = "storyPhoto") {
    setUploading(true);
    const photo = await shrinkPhoto(file);
    const type = photo === file ? file.type : "image/jpeg";
    const res = await createUpload(eventId, { kind: "image", contentType: type, size: photo.size });
    if (!res.ok) setStatus({ error: errorText(Object.values(res.fieldErrors ?? {})[0] ?? res.error) });
    else if ((await fetch(res.data.uploadUrl, { method: "PUT", body: photo, headers: { "content-type": type } })).ok) set({ [field]: res.data.url });
    else setStatus({ error: errorText("uploadFailed") });
    setUploading(false);
  }
  const colorLabels = { shade: t("colorShade"), hue: t("colorHue"), hex: t("colorHex") };

  async function uploadMusic(file: File) {
    setUploading(true);
    const res = await createUpload(eventId, { kind: "audio", contentType: file.type, size: file.size });
    if (!res.ok) setStatus({ error: errorText(Object.values(res.fieldErrors ?? {})[0] ?? res.error) });
    else if ((await fetch(res.data.uploadUrl, { method: "PUT", body: file, headers: { "content-type": file.type } })).ok)
      set({ musicUrl: res.data.url });
    else setStatus({ error: errorText("uploadFailed") });
    setUploading(false);
  }

  const saveBar = (
    <div className="flex flex-wrap items-center gap-2 panel p-3">
      <Button size="lg" onClick={save} pending={saving} disabled={!dirty}>
        {saving ? t("saving") : t("save")}
      </Button>
      <a href={`/e/${slug}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "lg" })}>
        <ExternalLink aria-hidden /> {t("view")}
      </a>
      <span aria-live="polite" className={cn("basis-full text-base", status.error ? "text-destructive" : "text-muted-foreground")}>
        {status.error ?? (status.saved ? t("saved") : dirty ? t("unsaved") : "")}
      </span>
    </div>
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
    <div className="grid min-w-0 gap-5">
      <section className="grid gap-3 panel panel-pad" aria-labelledby="page-style">
        <h2 id="page-style" className="text-lg">{t("style")}</h2>
        <p className="text-base text-muted-foreground">{t("styleHint")}</p>
        <div role="radiogroup" aria-labelledby="page-style" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {PAGE_STYLES.map((style) => {
            const [ground, paper, ink] = STYLE_SWATCH[style];
            const active = page.style === style;
            return (
              <button
                key={style}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => set({ style })}
                className={cn("grid content-start gap-2 rounded-xl border p-2 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50", active ? "border-primary ring-2 ring-primary/20" : "border-edge hover:bg-muted")}
              >
                <span aria-hidden className="grid h-24 overflow-hidden rounded-lg border" style={{ gridTemplateRows: "3fr 2fr" }}>
                  <span className="grid place-items-center" style={{ background: ground, color: ink }}>
                    <span className="h-0.5 w-8 rounded-full" style={{ background: "currentColor" }} />
                  </span>
                  <span style={{ background: paper }} />
                </span>
                <span className="px-1 font-medium">{t(`styles.${style}`)}</span>
                <span className="px-1 pb-1 text-sm text-muted-foreground">{t(`styleNotes.${style}`)}</span>
              </button>
            );
          })}
        </div>
        {page.style !== "classic" && (
          <div className="grid gap-2 border-t pt-4">
            <p className="font-medium">{t("cover")}</p>
            <p className="text-sm text-muted-foreground">{t("coverHint")}</p>
            <div className="flex flex-wrap items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- the host's own upload, a small preview */}
              {page.coverPhoto && <img src={page.coverPhoto} alt="" className="h-20 w-14 rounded-lg border object-cover" />}
              {canUpload ? (
                <FileButton accept="image/jpeg,image/png,image/webp" busy={uploading} onFile={(file) => void uploadPhoto(file, "coverPhoto")}>
                  <ImagePlus aria-hidden /> {page.coverPhoto ? t("changeCover") : t("addCover")}
                </FileButton>
              ) : (
                <p className="text-base text-muted-foreground">{errorText("storageUnavailable")}</p>
              )}
              {page.coverPhoto && (
                <Button variant="ghost" size="lg" onClick={() => set({ coverPhoto: "" })}>
                  {t("removeCover")}
                </Button>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="grid gap-3 panel panel-pad">
        <h2 className="text-lg">{t("sections")}</h2>
        <p className="text-base text-muted-foreground">{t("sectionsHint")}</p>
        <ol className="grid gap-2">
          {page.sections.map((s, i) => (
            <li key={s.key} className="flex items-center gap-2 rounded-lg border p-2">
              <label className="flex min-h-10 items-center gap-2 px-1">
                <Checkbox
                  checked={s.visible}
                  aria-label={`${t("show")}: ${s.title || tSection(s.key)}`}
                  onChange={(e) => set({ sections: page.sections.map((x) => (x.key === s.key ? { ...x, visible: e.target.checked } : x)) })}
                />
              </label>
              {editing === s.key ? (
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <Input
                    autoFocus
                    className="h-10 min-w-32 flex-1"
                    maxLength={80}
                    value={s.title}
                    placeholder={tSection(s.key)}
                    aria-label={t("titleFor", { title: tSection(s.key) })}
                    onChange={(e) => setTitle(s.key, e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && setEditing(null)}
                  />
                  {s.title && (
                    <Button variant="ghost" size="lg" onClick={() => setTitle(s.key, "")}>
                      {t("useDefault")}
                    </Button>
                  )}
                  <Button variant="outline" size="lg" onClick={() => setEditing(null)}>
                    {t("titleDone")}
                  </Button>
                </span>
              ) : (
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
                  <span className={cn("truncate font-medium", !s.visible && "text-muted-foreground line-through")}>{s.title || tSection(s.key)}</span>
                  {s.title && <span className="text-sm text-muted-foreground">{t("customTitle", { title: tSection(s.key) })}</span>}
                  <Button variant="ghost" size="sm" aria-label={`${t("editTitle")}: ${s.title || tSection(s.key)}`} onClick={() => setEditing(s.key)}>
                    <Pencil aria-hidden /> {t("editTitle")}
                  </Button>
                </span>
              )}
              <Button variant="ghost" size="icon-lg" aria-label={t("moveUp")} disabled={i === 0} onClick={() => moveSection(i, -1)}>
                <ArrowUp aria-hidden />
              </Button>
              <Button variant="ghost" size="icon-lg" aria-label={t("moveDown")} disabled={i === page.sections.length - 1} onClick={() => moveSection(i, 1)}>
                <ArrowDown aria-hidden />
              </Button>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-6 panel panel-pad">
      <Field id="welcome" label={t("welcome")}>
        <Textarea id="welcome" rows={4} maxLength={2000} value={page.welcome} onChange={(e) => set({ welcome: e.target.value })} />
      </Field>

      <Field id="dress" label={t("dressCode")} hint={t("dressCodeHint")}>
        <Textarea id="dress" maxLength={1000} value={page.dressCode} onChange={(e) => set({ dressCode: e.target.value })} />
      </Field>

      <div className="grid gap-2">
        <p className="font-medium">{t("dressColors")}</p>
        <p className="text-sm text-muted-foreground">{t("dressColorsHint")}</p>
        <div className="flex flex-wrap items-center gap-3">
          {page.dressColors.map((color, i) => (
            <span key={i} className="flex items-center gap-1 rounded-full border py-1 pr-1 pl-1.5">
              <ColorField className="size-8 shrink-0 rounded-full" label={t("dressColorN", { n: i + 1 })} labels={colorLabels} value={color} onChange={(hex) => set({ dressColors: page.dressColors.map((c, j) => (j === i ? hex : c)) })} />
              <Button variant="ghost" size="icon-sm" aria-label={t("removeColor", { n: i + 1 })} onClick={() => set({ dressColors: page.dressColors.filter((_, j) => j !== i) })}>
                <X aria-hidden />
              </Button>
            </span>
          ))}
          {page.dressColors.length < 6 && (
            <Button variant="outline" size="lg" onClick={() => set({ dressColors: [...page.dressColors, ["#6A1226", "#C98B8B", "#6B7A5E", "#4A3B36", "#D9C2A7", "#1F2A44"][page.dressColors.length]] })}>
              <Plus aria-hidden /> {t("addColor")}
            </Button>
          )}
        </div>
      </div>
      </div>

      <section className="grid gap-4 panel panel-pad">
        <h2 className="text-lg">{t("story")}</h2>
        <Field id="story" label={t("storyText")} hint={t("storyHint")}>
          <Textarea id="story" rows={4} maxLength={2000} value={page.story} onChange={(e) => set({ story: e.target.value })} />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- the host's own upload, a small preview */}
          {page.storyPhoto && <img src={page.storyPhoto} alt="" className="size-20 rounded-lg border object-cover" />}
          {canUpload ? (
            <FileButton accept="image/jpeg,image/png,image/webp" busy={uploading} onFile={(file) => void uploadPhoto(file)}>
              <ImagePlus aria-hidden /> {page.storyPhoto ? t("changePhoto") : t("addPhoto")}
            </FileButton>
          ) : (
            <p className="text-base text-muted-foreground">{errorText("storageUnavailable")}</p>
          )}
          {page.storyPhoto && (
            <Button variant="ghost" size="lg" onClick={() => set({ storyPhoto: "" })}>
              {t("removePhoto")}
            </Button>
          )}
        </div>
        <Field id="gifts" label={t("gifts")} hint={t("giftsHint")}>
          <Textarea id="gifts" maxLength={1000} value={page.gifts} onChange={(e) => set({ gifts: e.target.value })} />
        </Field>
      </section>

      <section className="grid gap-3 panel panel-pad">
        <h2 className="text-lg">{t("faq")}</h2>
        {page.faq.map((item, i) => (
          <div key={i} className="grid gap-2 rounded-lg border p-3">
            <Input
              className="h-10"
              maxLength={200}
              placeholder={t("question")}
              aria-label={t("question")} title={t("question")}
              value={item.q}
              onChange={(e) => set({ faq: page.faq.map((f, j) => (j === i ? { ...f, q: e.target.value } : f)) })}
            />
            <Textarea
              maxLength={2000}
              placeholder={t("answer")}
              aria-label={t("answer")} title={t("answer")}
              value={item.a}
              onChange={(e) => set({ faq: page.faq.map((f, j) => (j === i ? { ...f, a: e.target.value } : f)) })}
            />
            <Button variant="ghost" className="justify-self-end" onClick={() => set({ faq: page.faq.filter((_, j) => j !== i) })}>
              <Trash2 aria-hidden /> {t("remove")}
            </Button>
          </div>
        ))}
        {page.faq.length < 20 && (
          <Button variant="outline" className="justify-self-start" onClick={() => set({ faq: [...page.faq, { q: "", a: "" }] })}>
            <Plus aria-hidden /> {t("addFaq")}
          </Button>
        )}
      </section>

      <section className="grid gap-3 panel panel-pad">
        <h2 className="text-lg">{t("contact")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="c-name" label={t("contactName")}>
            <Input id="c-name" className="h-10" maxLength={100} value={page.contact.name} onChange={(e) => setContact({ name: e.target.value })} />
          </Field>
          <Field id="c-phone" label={t("contactPhone")}>
            <Input id="c-phone" type="tel" className="h-10" value={page.contact.phone} onChange={(e) => setContact({ phone: e.target.value })} />
          </Field>
          <Field id="c-email" label={t("contactEmail")}>
            <Input id="c-email" type="email" className="h-10" value={page.contact.email} onChange={(e) => setContact({ email: e.target.value })} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-base">
          <Checkbox checked={page.contact.whatsapp} onChange={(e) => setContact({ whatsapp: e.target.checked })} />
          {t("contactWhatsapp")}
        </label>
      </section>

      <section className="grid gap-2 panel panel-pad">
        <h2 className="text-lg">{t("music")}</h2>
        <p className="text-base text-muted-foreground">{t("musicHint")}</p>
        {page.musicUrl && <audio controls src={page.musicUrl} className="w-full" />}
        <div className="flex flex-wrap gap-2">
          {canUpload ? (
            <FileButton accept="audio/mpeg,audio/mp4" busy={!!uploading} onFile={(file) => {
                  void uploadMusic(file);
            }}>
              <Music aria-hidden /> {uploading ? t("uploading") : t("uploadMusic")}
            </FileButton>
          ) : (
            <p className="text-base text-muted-foreground">{errorText("storageUnavailable")}</p>
          )}
          {page.musicUrl && (
            <Button variant="ghost" size="lg" onClick={() => set({ musicUrl: "" })}>
              {t("removeMusic")}
            </Button>
          )}
        </div>
      </section>

      {/* Small screens: Save follows the last section, in the flow of the page, so it never covers a field. */}
      <div className="lg:hidden">{saveBar}</div>
    </div>
      {/* Wide screens only: the saved guest page in a phone-sized frame. Loaded lazily, so phones never fetch it. */}
      <aside aria-labelledby="guest-preview-title" className="sticky top-6 hidden gap-3 lg:grid">
        {saveBar}
        <h2 id="guest-preview-title" className="text-lg">{t("preview")}</h2>
        <div className="overflow-hidden rounded-[2rem] border-[6px] border-plum bg-guest shadow-raised">
          <iframe key={version} src={previewUrl} title={t("preview")} loading="lazy" className="block h-[min(34rem,calc(100dvh-16rem))] w-full" />
        </div>
        <p className="text-sm text-muted-foreground">{t("previewHint")}</p>
      </aside>
    </div>
  );
}
