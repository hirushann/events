"use client";

import { Pager, usePaged } from "@/components/pager";
import { toast } from "@/components/toast";
import { Download, ExternalLink, Globe, Lock, MessageCircle, Search, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { CopyButton as SharedCopyButton } from "@/components/copy-button";
import { EmptyState } from "@/components/empty-state";
import Link from "next/link";
import { useState, useTransition } from "react";
import { SendQueue } from "@/components/send-queue";
import { Button } from "@/components/ui/button";
import { INVITE_STAGES, type InviteStage } from "@/lib/guests";
import { cn } from "@/lib/utils";
import { markSent } from "../guests/actions";
import { Checkbox, Select } from "@/components/form";
import { Input } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { whatsappNumber } from "@/lib/guest-page";

type Message = { name: string; link: string; text: string };
type Household = { id: string; name: string; phone: string | null; url: string; text: string; stage: InviteStage };

export const STAGE_STYLE: Record<InviteStage, string> = {
  notSent: "bg-muted text-muted-foreground",
  sent: "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100",
  opened: "bg-indigo-100 text-indigo-900 dark:bg-indigo-900/40 dark:text-indigo-100",
  replied: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100",
};

const waLink = (text: string, phone?: string | null) =>
  `https://wa.me/${phone ? whatsappNumber(phone) : ""}?text=${encodeURIComponent(text)}`;

function CopyButton({ text, label }: { text: string; label: string }) {
  const t = useTranslations("share");
  return <SharedCopyButton text={text} label={label} copy={t("copy")} copied={t("copied")} />;
}

export function SharePanel({
  slug,
  languages,
  messages,
  qr,
  households,
  isProtected,
  openRsvp,
  eventId,
  published,
  canEdit,
}: {
  slug: string;
  languages: string[];
  messages: Record<string, Message>;
  qr: string;
  households: Household[];
  isProtected: boolean;
  openRsvp: boolean;
  eventId: string;
  /** Drafts can't be shared: links show "not ready yet" until the event is published. */
  published: boolean;
  canEdit: boolean;
}) {
  const t = useTranslations("share");
  const [lang, setLang] = useState(languages[0]);
  const msg = messages[lang];
  const [query, setQuery] = useState("");
  const [, startTransition] = useTransition();
  const sent = (id: string, on = true) => canEdit && startTransition(async () => void (await markSent(eventId, [id], on)));
  const count = (s: InviteStage) => households.filter((h) => h.stage === s).length;
  // The queue: households with a phone number that have not been sent their link yet, in list order.
  const queue = households.filter((h) => h.stage === "notSent" && h.phone).map((h) => ({ id: h.id, name: h.name, href: waLink(h.text, h.phone) }));
  const noPhone = households.filter((h) => h.stage === "notSent" && !h.phone).length;
  // A draft's links don't open yet: one way forward instead of a disabled button on every row.
  const publishFirst = canEdit ? (
    <Link href={`/dashboard/events/${eventId}?publish=1`} className={buttonVariants({ size: "lg" })}>
      <Globe aria-hidden /> {t("publishToShare")}
    </Link>
  ) : (
    <p className="flex items-center gap-2 text-base text-muted-foreground">
      <Lock aria-hidden className="size-4" /> {t("helperDraftNote")}
    </p>
  );
  const shown = households.filter((h) => h.name.toLowerCase().includes(query.trim().toLowerCase()));
  const paged = usePaged(shown);
  // Bulk: tick households (or all that match the search) and mark them sent or not sent in one go.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const picked = shown.filter((h) => selected.has(h.id));
  const allPicked = shown.length > 0 && picked.length === shown.length;
  const canBulk = published && canEdit;
  const markPicked = (on: boolean) =>
    startTransition(async () => {
      const res = await markSent(eventId, picked.map((h) => h.id), on);
      if (res.ok) toast(t(on ? "bulkSent" : "bulkNotSent", { count: picked.length }));
      setSelected(new Set());
    });

  return (
    <div className="grid w-full gap-5">
      <section className="grid gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid gap-1">
            <h2 className="text-lg font-semibold">{t("personal")}</h2>
            <p className="max-w-xl text-base text-muted-foreground">{t("personalHint")}</p>
          </div>
          {households.length > 8 && (
            <label className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="h-10 pl-9" />
            </label>
          )}
        </div>
        {households.length > 0 && (
          <ul className="flex flex-wrap gap-2 text-base" aria-label={t("progress")}>
            {INVITE_STAGES.map((s) => (
              <li key={s} className={cn("rounded-full px-2.5 py-0.5 font-medium tabular-nums", STAGE_STYLE[s])}>
                {t(`stageCount.${s}`, { count: count(s) })}
              </li>
            ))}
          </ul>
        )}
        {!published && households.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/40 px-4 py-3">
            <p className="flex-1 text-base">{t("draftRows")}</p>
            {publishFirst}
          </div>
        )}
        {published && canEdit && (
          <SendQueue
            items={queue}
            onSent={(id) => sent(id)}
            labels={{
              title: t("queue.title"),
              hint: t("queue.hint"),
              next: (name) => t("queue.next", { name }),
              skip: t("queue.skip"),
              left: (n) => t("queue.left", { count: n }),
              done: t("queue.done"),
              startOver: t("queue.startOver"),
            }}
          />
        )}
        {published && noPhone > 0 && <p className="text-base text-muted-foreground">{t("queue.noPhone", { count: noPhone })}</p>}
        {households.length === 0 ? (
          <EmptyState icon={Users} body={t("noHouseholds")} className="py-8">
            <Link href={`/dashboard/events/${eventId}/guests`} className={buttonVariants({ size: "lg" })}>
              {t("addGuests")}
            </Link>
          </EmptyState>
        ) : (
          <>
          {canBulk && (
            <div className="sticky top-0 z-10 flex min-h-12 flex-wrap items-center gap-2 rounded-lg border bg-background px-4 py-1.5 shadow-xs">
              <label className="flex items-center gap-2 text-base font-medium">
                <Checkbox checked={allPicked} onChange={() => setSelected(allPicked ? new Set() : new Set(shown.map((h) => h.id)))} />
                {picked.length ? t("selected", { count: picked.length }) : t("selectAll", { count: shown.length })}
              </label>
              {picked.length > 0 && (
                <>
                  <span className="flex-1" />
                  <Button variant="outline" onClick={() => markPicked(true)}>
                    {t("markSent")}
                  </Button>
                  <Button variant="ghost" onClick={() => markPicked(false)}>
                    {t("markNotSent")}
                  </Button>
                </>
              )}
            </div>
          )}
          <ul className="divide-y rounded-xl border">
            {paged.rows.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 transition-colors hover:bg-muted/40">
                {canBulk && <Checkbox aria-label={t("select", { name: h.name })} checked={selected.has(h.id)} onChange={() => setSelected((old) => { const next = new Set(old); if (!next.delete(h.id)) next.add(h.id); return next; })} />}
                <span className="grid min-w-40 flex-1 justify-items-start gap-0.5">
                  <span className="font-medium">{h.name}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-sm font-medium", STAGE_STYLE[h.stage])}>{t(`stage.${h.stage}`)}</span>
                </span>
                {!published ? null : (
                  <>
                    {canEdit && (h.stage === "notSent" || h.stage === "sent") && (
                      <Button variant="ghost" size="lg" aria-label={`${t(h.stage === "sent" ? "markNotSent" : "markSent")}: ${h.name}`} onClick={() => sent(h.id, h.stage !== "sent")}>
                        {t(h.stage === "sent" ? "markNotSent" : "markSent")}
                      </Button>
                    )}
                    <CopyButton text={h.url} label={h.name} />
                    <a
                      href={waLink(h.text, h.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${t("whatsapp")}: ${h.name}`}
                      className={buttonVariants({ size: "lg" })}
                      onClick={() => sent(h.id)}
                    >
                      <MessageCircle aria-hidden /> WhatsApp
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="text-base text-muted-foreground">{t("noMatches")}</p>}
          <Pager {...paged} labels={{ range: (from, to, total) => t("pager.range", { from, to, total }), prev: t("pager.prev"), next: t("pager.next") }} />
          </>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_auto]">
      <section className="grid content-start gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-semibold">{t("link")}</h2>
        <p className="max-w-xl text-base text-muted-foreground">{openRsvp ? t("linkHintOpen") : t("linkHint")}</p>
        {languages.length > 1 && (
          <label className="grid max-w-xs gap-1.5 text-base font-medium">
            {t("messageLanguage")}
            <Select value={lang} onChange={(e) => setLang(e.target.value)}>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {messages[l].name}
                </option>
              ))}
            </Select>
          </label>
        )}
        <p className="rounded-xl border bg-muted/40 px-3.5 py-2.5 font-medium break-all">{msg.link}</p>
        <div className="flex flex-wrap gap-2">
          {published ? (
            <>
              <CopyButton text={msg.link} label={t("link")} />
              <a href={waLink(msg.text)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "lg" })}>
                <MessageCircle aria-hidden /> {t("whatsapp")}
              </a>
            </>
          ) : (
            publishFirst
          )}
          <a href={msg.link} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "ghost", size: "lg" })}>
            <ExternalLink aria-hidden /> {t("open")}
          </a>
        </div>
        {isProtected && <p className="text-base text-muted-foreground">{t("protectedNote")}</p>}
      </section>

      <section className="grid content-start justify-items-start gap-3 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-semibold">{t("qr")}</h2>
        <p className="text-base text-muted-foreground">{t("qrHint")}</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL generated on the server */}
        <img src={qr} alt={`${t("qr")}: ${messages[languages[0]].link}`} width={168} height={168} className="rounded-xl border bg-white p-1" />
        <a href={qr} download={`${slug}-qr.png`} className={buttonVariants({ variant: "outline", size: "lg" })}>
          <Download aria-hidden /> {t("downloadQr")}
        </a>
      </section>
      </div>

    </div>
  );
}
