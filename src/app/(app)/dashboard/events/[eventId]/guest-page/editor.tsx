"use client";

import { ArrowDown, ArrowUp, ExternalLink, Music, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Field, Textarea, useErrorText } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { GuestPage } from "@/lib/guest-page";
import { cn } from "@/lib/utils";
import { createUpload } from "../design/actions";
import { saveGuestPage } from "./actions";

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

  const set = (patch: Partial<GuestPage>) => {
    setPage((p) => ({ ...p, ...patch }));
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
      if (res.ok) setVersion((v) => v + 1);
      setStatus(res.ok ? { saved: true } : { error: errorText(Object.values(res.fieldErrors ?? {})[0] ?? res.error) });
    });
  }

  async function uploadMusic(file: File) {
    setUploading(true);
    const res = await createUpload(eventId, { kind: "audio", contentType: file.type, size: file.size });
    if (!res.ok) setStatus({ error: errorText(Object.values(res.fieldErrors ?? {})[0] ?? res.error) });
    else if ((await fetch(res.data.uploadUrl, { method: "PUT", body: file, headers: { "content-type": file.type } })).ok)
      set({ musicUrl: res.data.url });
    else setStatus({ error: errorText("uploadFailed") });
    setUploading(false);
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
    <div className="grid min-w-0 gap-5">
      <section className="grid gap-3 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-semibold">{t("sections")}</h2>
        <p className="text-sm text-muted-foreground">{t("sectionsHint")}</p>
        <ol className="grid gap-2">
          {page.sections.map((s, i) => (
            <li key={s.key} className="flex items-center gap-2 rounded-lg border p-2">
              <label className="flex min-h-10 items-center gap-2 px-1">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={s.visible}
                  aria-label={`${t("show")} title={t("show")}: ${tSection(s.key)}`}
                  onChange={(e) => set({ sections: page.sections.map((x) => (x.key === s.key ? { ...x, visible: e.target.checked } : x)) })}
                />
              </label>
              <Input
                className="h-10 flex-1"
                maxLength={80}
                value={s.title}
                placeholder={t("titlePlaceholder", { title: tSection(s.key) })}
                aria-label={tSection(s.key)}
                onChange={(e) => set({ sections: page.sections.map((x) => (x.key === s.key ? { ...x, title: e.target.value } : x)) })}
              />
              <Button variant="ghost" size="icon-lg" aria-label={t("moveUp")} title={t("moveUp")} disabled={i === 0} onClick={() => moveSection(i, -1)}>
                <ArrowUp aria-hidden />
              </Button>
              <Button variant="ghost" size="icon-lg" aria-label={t("moveDown")} title={t("moveDown")} disabled={i === page.sections.length - 1} onClick={() => moveSection(i, 1)}>
                <ArrowDown aria-hidden />
              </Button>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-6 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
      <Field id="welcome" label={t("welcome")}>
        <Textarea id="welcome" rows={4} maxLength={2000} value={page.welcome} onChange={(e) => set({ welcome: e.target.value })} />
      </Field>

      <Field id="dress" label={t("dressCode")} hint={t("dressCodeHint")}>
        <Textarea id="dress" maxLength={1000} value={page.dressCode} onChange={(e) => set({ dressCode: e.target.value })} />
      </Field>
      </div>

      <section className="grid gap-3 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-semibold">{t("faq")}</h2>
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

      <section className="grid gap-3 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-semibold">{t("contact")}</h2>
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
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={page.contact.whatsapp} onChange={(e) => setContact({ whatsapp: e.target.checked })} />
          {t("contactWhatsapp")}
        </label>
      </section>

      <section className="grid gap-2 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-semibold">{t("music")}</h2>
        <p className="text-sm text-muted-foreground">{t("musicHint")}</p>
        {page.musicUrl && <audio controls src={page.musicUrl} className="w-full" />}
        <div className="flex flex-wrap gap-2">
          {canUpload ? (
            <label className={cn(buttonVariants({ variant: "outline", size: "lg" }), "cursor-pointer", uploading && "pointer-events-none opacity-50")}>
              <Music aria-hidden /> {uploading ? t("uploading") : t("uploadMusic")}
              <input
                type="file"
                accept="audio/mpeg,audio/mp4"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void uploadMusic(file);
                }}
              />
            </label>
          ) : (
            <p className="text-sm text-muted-foreground">{errorText("storageUnavailable")}</p>
          )}
          {page.musicUrl && (
            <Button variant="ghost" size="lg" onClick={() => set({ musicUrl: "" })}>
              {t("removeMusic")}
            </Button>
          )}
        </div>
      </section>

      <div className="sticky bottom-20 z-10 flex flex-wrap items-center gap-3 rounded-2xl border bg-card/95 p-3 shadow-lg backdrop-blur md:bottom-4">
        <Button size="lg" onClick={save} disabled={saving}>
          {t("save")}
        </Button>
        <a href={`/e/${slug}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "lg" })}>
          <ExternalLink aria-hidden /> {t("view")}
        </a>
        <span aria-live="polite" className={cn("text-sm", status.error ? "text-destructive" : "text-muted-foreground")}>
          {status.error ?? (status.saved && t("saved"))}
        </span>
      </div>
    </div>
      {/* Wide screens only: the saved guest page in a phone-sized frame. Loaded lazily, so phones never fetch it. */}
      <aside aria-labelledby="guest-preview-title" className="sticky top-6 hidden gap-2 xl:grid">
        <h2 id="guest-preview-title" className="text-lg font-semibold">{t("preview")}</h2>
        <div className="overflow-hidden rounded-[2rem] border-[6px] border-ink/85 bg-paper shadow-lg">
          <iframe key={version} src={previewUrl} title={t("preview")} loading="lazy" className="block h-[36rem] w-full" />
        </div>
        <p className="text-xs text-muted-foreground">{t("previewHint")}</p>
      </aside>
    </div>
  );
}
