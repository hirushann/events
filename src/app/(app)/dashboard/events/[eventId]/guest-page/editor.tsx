"use client";

import { ArrowDown, ArrowUp, ExternalLink, Music, Pencil, Plus, Trash2 } from "lucide-react";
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
      }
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

  const saveBar = (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3 shadow-xs">
      <Button size="lg" onClick={save} disabled={saving || !dirty}>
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
      <section className="grid gap-3 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-semibold">{t("sections")}</h2>
        <p className="text-base text-muted-foreground">{t("sectionsHint")}</p>
        <ol className="grid gap-2">
          {page.sections.map((s, i) => (
            <li key={s.key} className="flex items-center gap-2 rounded-lg border p-2">
              <label className="flex min-h-10 items-center gap-2 px-1">
                <input
                  type="checkbox"
                  className="size-4"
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
        <label className="flex items-center gap-2 text-base">
          <input type="checkbox" className="size-4" checked={page.contact.whatsapp} onChange={(e) => setContact({ whatsapp: e.target.checked })} />
          {t("contactWhatsapp")}
        </label>
      </section>

      <section className="grid gap-2 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-semibold">{t("music")}</h2>
        <p className="text-base text-muted-foreground">{t("musicHint")}</p>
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
        <h2 id="guest-preview-title" className="text-lg font-semibold">{t("preview")}</h2>
        <div className="overflow-hidden rounded-[2rem] border-[6px] border-ink/85 bg-paper shadow-lg">
          <iframe key={version} src={previewUrl} title={t("preview")} loading="lazy" className="block h-[min(34rem,calc(100dvh-16rem))] w-full" />
        </div>
        <p className="text-sm text-muted-foreground">{t("previewHint")}</p>
      </aside>
    </div>
  );
}
