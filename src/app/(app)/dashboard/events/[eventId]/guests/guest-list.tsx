"use client";

import type { ReactNode } from "react";
import { Pager, usePaged } from "@/components/pager";
import { ask } from "@/components/confirm";
import { toast } from "@/components/toast";
import { Copy, Download, FileUp, Info, Link2, MessageCircle, Pencil, Plus, RefreshCw, Search, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { EmptyState } from "@/components/empty-state";
import { Checkbox, Select, useErrorText } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tip } from "@/components/tooltip";
import { listTotals, SIDES, STATUSES, type HouseholdStatus, type InviteStage } from "@/lib/guests";
import { cn } from "@/lib/utils";
import { bulkUpdate, regenerateToken, restoreHouseholds, sendInvites } from "./actions";
import { HouseholdForm } from "./household-form";
import { ImportPanel } from "./import-panel";
import { Sheet } from "./sheet";

export type HouseholdRow = {
  id: string;
  name: string;
  phone: string;
  email: string;
  side: string;
  tags: string[];
  seatCap: number;
  plusOne: boolean;
  selfAdded: boolean;
  optedOut: boolean;
  message: { channel: "WHATSAPP" | "SMS" | "EMAIL"; status: "QUEUED" | "SENT" | "DELIVERED" | "READ" | "FAILED" } | null;
  functionIds: string[];
  members: { id: string; name: string }[];
  status: HouseholdStatus;
  /** Invitation progress: not sent, sent, opened or replied. */
  stage: InviteStage;
  attending: number;
  url: string;
  updatedAt: number;
};

const SORTS = ["name", "status", "updated", "size"] as const;
const MSG_STYLE: Record<string, string> = {
  QUEUED: "text-muted-foreground",
  SENT: "text-muted-foreground",
  DELIVERED: "text-foreground",
  READ: "text-success",
  FAILED: "text-destructive",
};
const STATUS_STYLE: Record<HouseholdStatus, string> = {
  attending: "bg-success/10 text-success",
  maybe: "bg-warning/10 text-warning",
  declined: "bg-destructive/10 text-destructive",
  pending: "bg-muted text-muted-foreground",
};

export function GuestList({
  eventId,
  households,
  functions,
  canEdit,
  messaging,
  importLock,
}: {
  eventId: string;
  households: HouseholdRow[];
  functions: { id: string; name: string }[];
  canEdit: boolean;
  /** WhatsApp/SMS sending (off in prototype mode). */
  messaging: boolean;
  /** Shown in the import sheet instead of the importer when the event's plan has no import. */
  importLock?: ReactNode;
}) {
  const t = useTranslations("guests");
  const errorText = useErrorText();
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim().toLowerCase());
  const [side, setSide] = useState("");
  const [tag, setTag] = useState("");
  const [fn, setFn] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<(typeof SORTS)[number]>("name");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drawer, setDrawer] = useState<HouseholdRow | "new" | "import" | null>(null);
  const [bulkTag, setBulkTag] = useState("");
  const [notice, setNotice] = useState<{ text: string; error?: boolean; credits?: boolean }>();
  const [pending, startTransition] = useTransition();

  const allTags = useMemo(() => [...new Set(households.flatMap((h) => h.tags))].sort(), [households]);

  const shown = useMemo(() => {
    const list = households.filter(
      (h) =>
        (!side || h.side === side) &&
        (!tag || h.tags.includes(tag)) &&
        (!fn || h.functionIds.includes(fn)) &&
        (!status || h.status === status) &&
        (!q || [h.name, h.phone, h.email, ...h.tags, ...h.members.map((m) => m.name)].some((s) => s.toLowerCase().includes(q))),
    );
    const by: Record<typeof sort, (a: HouseholdRow, b: HouseholdRow) => number> = {
      name: (a, b) => a.name.localeCompare(b.name),
      status: (a, b) => STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status) || a.name.localeCompare(b.name),
      updated: (a, b) => b.updatedAt - a.updatedAt,
      size: (a, b) => b.seatCap - a.seatCap || a.name.localeCompare(b.name),
    };
    return list.sort(by[sort]);
  }, [households, side, tag, fn, status, q, sort]);

  // Selection only counts households still on the list (deleted or filtered-out ones drop out).
  // Long lists come a page at a time; filters, sorting, "select all" and the bulk actions still cover every match.
  const paged = usePaged(shown);
  const pagerLabels = { range: (from: number, to: number, total: number) => t("pager.range", { from, to, total }), prev: t("pager.prev"), next: t("pager.next") };
  const picked = shown.filter((h) => selected.has(h.id));
  const allPicked = shown.length > 0 && picked.length === shown.length;
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const say = (text: string, error = false) => setNotice({ text, error });
  const copy = async (text: string, done: string) => {
    await navigator.clipboard.writeText(text);
    say(done);
  };
  const bulk = (input: Parameters<typeof bulkUpdate>[1], done: (count: number) => string) =>
    startTransition(async () => {
      const res = await bulkUpdate(eventId, input);
      if (!res.ok) return say(errorText(res.error)!, true);
      say(done(res.data.count));
      setBulkTag("");
    });

  const totals = listTotals(households);
  // Guests can answer Attending or Can't make it; "Maybe" is only offered while some old reply still has it.
  const statuses = STATUSES.filter((s) => s !== "maybe" || households.some((h) => h.status === "maybe"));
  const filtered = shown.length !== households.length;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {canEdit && (
          <>
            <Button size="lg" onClick={() => setDrawer("new")}>
              <Plus aria-hidden /> {t("add")}
            </Button>
            <Button variant="outline" size="lg" onClick={() => setDrawer("import")}>
              <FileUp aria-hidden /> {t("import.open")}
            </Button>
          </>
        )}
        <a href={`/api/events/${eventId}/guests/xlsx`} className={buttonVariants({ variant: "outline", size: "lg" })} download>
          <Download aria-hidden /> {t("exportXlsx")}
        </a>
        <a href={`/api/events/${eventId}/guests/pdf`} className={buttonVariants({ variant: "outline", size: "lg" })} download>
          <Download aria-hidden /> {t("exportPdf")}
        </a>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <label className="relative sm:col-span-2">
          <span className="sr-only">{t("search")}</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} className="h-10 pl-8" />
        </label>
        <Select aria-label={t("fields.side")} value={side} onChange={(e) => setSide(e.target.value)}>
          <option value="">{t("anySide")}</option>
          {SIDES.map((s) => <option key={s} value={s}>{t(`sides.${s}`)}</option>)}
        </Select>
        <Select aria-label={t("fields.tags")} value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">{t("anyTag")}</option>
          {allTags.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        <Select aria-label={t("fields.functions")} value={fn} onChange={(e) => setFn(e.target.value)}>
          <option value="">{t("anyFunction")}</option>
          {functions.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </Select>
        <Select aria-label={t("columns.status")} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t("anyStatus")}</option>
          {statuses.map((s) => <option key={s} value={s}>{t(`statuses.${s}`)}</option>)}
        </Select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-base text-muted-foreground">
        <p aria-live="polite" className="flex flex-wrap items-center gap-1.5">
          {filtered && <span>{t("countShown", { shown: shown.length, total: households.length })} ·</span>}
          <span>{t("countTotals", totals)}</span>
          <Tip label={t("countHelp")}>
            <button type="button" aria-label={t("countHelp")} className="grid size-6 place-items-center rounded-full outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
              <Info className="size-4" aria-hidden />
            </button>
          </Tip>
        </p>
        <label className="flex items-center gap-2">
          {t("sort")}
          <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-9 w-auto">
            {SORTS.map((s) => <option key={s} value={s}>{t(`sorts.${s}`)}</option>)}
          </Select>
        </label>
      </div>

      {notice && (
        <p role={notice.error ? "alert" : "status"} className={cn("text-base", notice.error ? "text-destructive" : "text-success")}>
          {notice.text}
          {notice.credits && (
            <>
              {" "}
              <Link href={`/dashboard/events/${eventId}/messages`} className="underline underline-offset-2">{t("buyCredits")}</Link>
            </>
          )}
        </p>
      )}

      {canEdit && picked.length > 0 && (
        <div role="region" aria-label={t("bulk")} className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-background p-2 shadow-card">
          <span className="px-1 text-base font-medium">{t("selected", { count: picked.length })}</span>
          <form
            className="flex gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (bulkTag.trim()) bulk({ action: "tag", ids: picked.map((h) => h.id), tag: bulkTag.trim() }, (count) => t("tagged", { count }));
            }}
          >
            <Input aria-label={t("bulkTag")} placeholder={t("bulkTag")} value={bulkTag} onChange={(e) => setBulkTag(e.target.value)} list="guest-tags" className="h-9 w-32" maxLength={32} />
            <datalist id="guest-tags">{allTags.map((s) => <option key={s} value={s} />)}</datalist>
            <Button type="submit" variant="outline" size="lg" pending={pending}>{t("apply")}</Button>
          </form>
          <Select
            aria-label={t("bulkInvite")}
            value=""
            disabled={pending}
            onChange={(e) => e.target.value && bulk({ action: "invite", ids: picked.map((h) => h.id), functionId: e.target.value }, (count) => t("invited", { count }))}
            className="h-9 w-auto"
          >
            <option value="">{t("bulkInvite")}</option>
            {functions.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </Select>
          {messaging && (
            <Button
            variant="outline"
            size="lg"
            disabled={pending}
            onClick={async () => {
              if (!(await ask(t("confirmInvite", { count: picked.length }), t("confirmInviteYes")))) return;
              startTransition(async () => {
                const res = await sendInvites(eventId, picked.map((h) => h.id));
                if (res.ok) return say(t("invitesQueued", { count: res.data.queued, cost: res.data.cost }));
                setNotice({ text: res.error === "noCredits" ? t("needCredits", { count: Number(res.fieldErrors?.credits ?? 0) }) : errorText(res.error)!, error: true, credits: res.error === "noCredits" });
              });
            }}
          >
            <MessageCircle aria-hidden /> {t("sendInvite")}
            </Button>
          )}
          <Button variant="outline" size="lg" onClick={() => copy(picked.map((h) => `${h.name}: ${h.url}`).join("\n"), t("linksCopied", { count: picked.length }))}>
            <Copy aria-hidden /> {t("copyLinks")}
          </Button>
          <Button
            variant="destructive"
            size="lg"
            disabled={pending}
            onClick={async () => {
              if (!(await ask(t("confirmDelete", { count: picked.length }), t("delete"), true))) return;
              const ids = picked.map((h) => h.id);
              setSelected(new Set());
              startTransition(async () => {
                const res = await bulkUpdate(eventId, { action: "delete", ids });
                if (!res.ok) return say(errorText(res.error)!, true);
                setNotice(undefined);
                // Deleted households are only hidden, so Undo can bring them back with the same links.
                toast(t("deleted", { count: res.data.count }), {
                  action: {
                    label: t("undo"),
                    run: () =>
                      startTransition(async () => {
                        const back = await restoreHouseholds(eventId, ids);
                        toast(back.ok ? t("restored", { count: back.data.count }) : errorText(back.error)!, { tone: back.ok ? "ok" : "error" });
                      }),
                  },
                });
              });
            }}
          >
            <Trash2 aria-hidden /> {t("delete")}
          </Button>
        </div>
      )}

      {households.length === 0 ? (
        <EmptyState icon={Users} title={t("emptyTitle")} body={t("empty")}>
          {canEdit && (
            <>
              <Button size="lg" onClick={() => setDrawer("new")}>
                <Plus aria-hidden /> {t("add")}
              </Button>
              <Button variant="outline" size="lg" onClick={() => setDrawer("import")}>
                <FileUp aria-hidden /> {t("import.open")}
              </Button>
            </>
          )}
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState icon={Search} body={t("noMatches")} />
      ) : (
        <div className="overflow-x-auto panel max-md:border-0 max-md:bg-transparent max-md:shadow-none xl:overflow-x-clip">
          <table className="w-full text-base max-md:block">
            {/* On wide screens the table fits, so the column names can stay in view while the page scrolls. */}
            <thead className={cn("bg-muted text-left text-xs tracking-wide text-muted-foreground uppercase max-md:sr-only xl:sticky xl:z-[5]", picked.length > 0 ? "xl:top-[3.375rem]" : "xl:top-0")}>
              <tr>
                {canEdit && (
                  <th className="w-10 py-2 pr-1 pl-4">
                    <Checkbox aria-label={t("selectAll")} checked={allPicked} onChange={() => setSelected(allPicked ? new Set() : new Set(shown.map((h) => h.id)))} />
                  </th>
                )}
                {(["household", "members", "side", "tags", "functions", "seats", "status"] as const).map((c) => (
                  <th key={c} className="px-3 py-2.5 font-medium">{t(`columns.${c}`)}</th>
                ))}
                <th className="p-2"><span className="sr-only">{t("columns.actions")}</span></th>
              </tr>
            </thead>
            <tbody className="max-md:grid max-md:gap-3">
              {paged.rows.map((h) => (
                <tr key={h.id} className={cn("border-t align-top transition-colors md:hover:bg-muted/40 max-md:grid max-md:bg-card max-md:gap-x-3 max-md:gap-y-1 max-md:rounded-lg max-md:border max-md:p-3", canEdit && "max-md:grid-cols-[auto_1fr]")}>
                  {canEdit && (
                    <td className="py-3 pr-1 pl-4 max-md:row-span-6 max-md:p-0 max-md:pt-1">
                      <Checkbox aria-label={t("select", { name: h.name })} checked={selected.has(h.id)} onChange={() => toggle(h.id)} />
                    </td>
                  )}
                  <td className="px-3 py-3 max-md:p-0">
                    <div className="font-medium">
                      {h.name}
                      {h.selfAdded && <span className="ml-1.5 rounded-full border px-1.5 py-0.5 text-xs font-normal text-muted-foreground">{t("selfAdded")}</span>}
                    </div>
                    {h.phone && <div className="text-sm text-muted-foreground">{h.phone}</div>}
                  </td>
                  <td className="px-3 py-3 text-muted-foreground max-md:p-0">{h.members.map((m) => m.name).join(", ")}</td>
                  <td className="px-3 py-3 whitespace-nowrap max-md:hidden">{h.side ? t(`sides.${h.side as (typeof SIDES)[number]}`) : "—"}</td>
                  <td className="px-3 py-3 max-md:p-0">
                    <div className="flex flex-wrap gap-1">
                      {h.side && <span className="rounded-full border px-2 py-0.5 text-sm md:hidden">{t(`sides.${h.side as (typeof SIDES)[number]}`)}</span>}
                      {h.tags.map((s) => <span key={s} className="rounded-full bg-muted px-2 py-0.5 text-sm">{s}</span>)}
                    </div>
                  </td>
                  <td className="px-3 py-3 md:min-w-32 max-md:p-0 max-md:text-sm">{functions.length > 1 && functions.every((f) => h.functionIds.includes(f.id)) ? t("anyFunction") : functions.filter((f) => h.functionIds.includes(f.id)).map((f) => f.name).join(", ") || "—"}</td>
                  <td className="px-3 py-3 whitespace-nowrap max-md:p-0 max-md:text-sm">
                    <span className="md:sr-only">{t("columns.seats")}: </span>
                    {h.seatCap}{h.plusOne && " +1"}
                  </td>
                  <td className="px-3 py-3 max-md:p-0">
                    <span className={cn("inline-block rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", STATUS_STYLE[h.status])}>
                      {t(`statuses.${h.status}`)}
                      {h.status === "attending" && ` · ${h.attending}`}
                    </span>
                    {h.stage !== "replied" && <span className="mt-1 block text-xs whitespace-nowrap text-muted-foreground">{t(`stage.${h.stage}`)}</span>}
                    {!messaging ? null : h.optedOut ? (
                      <span className="mt-1 block text-sm text-muted-foreground">{t("optedOut")}</span>
                    ) : (
                      h.message && (
                        <span className={cn("mt-1 block text-sm whitespace-nowrap", MSG_STYLE[h.message.status])}>
                          {h.message.channel === "SMS" ? "SMS" : "WhatsApp"}: {t(`msgStatus.${h.message.status}`)}
                        </span>
                      )
                    )}
                  </td>
                  <td className={cn("px-2 py-1.5 max-md:p-0", canEdit && "max-md:col-start-2")}>
                    <div className="flex gap-0.5 text-muted-foreground md:justify-end">
                        <Button tip={t("copyLink")} variant="ghost" size="icon-lg" aria-label={`${t("copyLink")}: ${h.name}`} onClick={() => copy(h.url, t("linkCopied", { name: h.name }))}>
                          <Link2 aria-hidden />
                        </Button>
                      {canEdit && (
                        <>
                          <Button
                            tip={t("newLinkTip")}
                            variant="ghost"
                            size="icon-lg"
                            aria-label={`${t("newLink")}: ${h.name}`}
                            disabled={pending}
                            onClick={async () => {
                              if (!(await ask(t("confirmNewLink", { name: h.name }), t("newLink")))) return;
                              startTransition(async () => {
                                const res = await regenerateToken(eventId, h.id);
                                say(res.ok ? t("newLinkDone", { name: h.name }) : errorText(res.error)!, !res.ok);
                              });
                            }}
                          >
                            <RefreshCw aria-hidden />
                          </Button>
                            <Button tip={t("edit")} variant="ghost" size="icon-lg" aria-label={`${t("edit")}: ${h.name}`} onClick={() => setDrawer(h)}>
                              <Pencil aria-hidden />
                            </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager {...paged} labels={pagerLabels} />

      <Sheet
        open={drawer !== null && drawer !== "import"}
        onClose={() => setDrawer(null)}
        title={drawer === "new" ? t("drawer.addTitle") : t("drawer.editTitle")}
        closeLabel={t("drawer.close")}
      >
        {drawer !== null && drawer !== "import" && (
          <HouseholdForm
            key={drawer === "new" ? "new" : drawer.id}
            eventId={eventId}
            household={drawer === "new" ? null : drawer}
            functions={functions}
            onDone={() => setDrawer(null)}
          />
        )}
      </Sheet>
      <Sheet open={drawer === "import"} onClose={() => setDrawer(null)} title={t("import.title")} closeLabel={t("drawer.close")} size="lg">
        {importLock ?? <ImportPanel eventId={eventId} onDone={() => setDrawer(null)} />}
      </Sheet>
    </div>
  );
}
