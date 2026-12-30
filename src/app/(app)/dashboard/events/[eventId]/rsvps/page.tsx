import { FileDown, Lock, Users } from "lucide-react";
import { FeatureLock } from "@/components/feature-lock";
import { hasFeature } from "@/lib/plans";
import { planInfo } from "@/server/settings";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { getFormatter, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { SIDES } from "@/lib/guests";
import { readReminderDays, remindedRecently } from "@/lib/reminders";
import { rsvpClosed } from "@/lib/rsvp-rules";
import { rsvpStats, type Breakdown, type QuestionSummary } from "@/lib/rsvp-stats";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { whatsappNumber } from "@/lib/guest-page";
import { eventLanguages, guestUrl, householdLocale } from "@/server/guest";
import { loadEventRsvpData, loadNotes } from "@/server/rsvp";
import { AutoRefresh } from "./auto-refresh";
import { QuestionsEditor } from "./questions-editor";
import { RemindersPanel, WhatsappReminder } from "./reminders-panel";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("event.tabs", "rsvps");

const card = "grid min-w-0 gap-4 panel p-5";

/** Stacked bar: attending / declined / pending. Numbers are also in text, so the bar is decorative. */
function StackedBar({ attending, declined, pending }: { attending: number; declined: number; pending: number }) {
  const total = attending + declined + pending || 1;
  return (
    <div aria-hidden className="flex h-3 overflow-hidden rounded-full bg-muted">
      <div className="bg-success" style={{ width: `${(attending / total) * 100}%` }} />
      <div className="bg-destructive" style={{ width: `${(declined / total) * 100}%` }} />
      <div className="bg-muted-foreground/30" style={{ width: `${(pending / total) * 100}%` }} />
    </div>
  );
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
      <div className="h-full bg-primary" style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  );
}

export default async function RsvpsPage({ params }: PageProps<"/dashboard/events/[eventId]/rsvps">) {
  const { eventId } = await params;
  const { event, role } = await requireEventAccess(eventId);
  const canEdit = role !== "HELPER";
  const [t, tGuests, format] = await Promise.all([getTranslations("rsvpDashboard"), getTranslations("guests"), getFormatter()]);
  const data = await loadEventRsvpData(event.id);
  const info = await planInfo();
  const has = { reminders: hasFeature(event.plan, "reminders", info), caterer: hasFeature(event.plan, "caterer", info) };
  const notes = await loadNotes(event.id);
  const stats = rsvpStats(data.households, data.functions, data.questions, [tGuests("yes"), tGuests("no")]);

  const reminders = await db.message.findMany({
    where: { eventId: event.id, kind: { startsWith: "reminder:" } },
    orderBy: { createdAt: "desc" },
    take: 500,
    select: {
      householdId: true,
      status: true,
      channel: true,
      createdAt: true,
      to: true,
      error: true,
    },
  });
  const lastReminder = new Map<string, (typeof reminders)[number]>();
  for (const m of reminders) if (m.householdId && !lastReminder.has(m.householdId)) lastReminder.set(m.householdId, m);
  // Reminded on WhatsApp in the last day: left out of the "send next" queue so nobody is nudged twice.
  const remindedToday = remindedRecently(reminders);
  const fnName = new Map(data.functions.map((f) => [f.id, f.name]));
  const sideLabel = (key: string) => (SIDES.includes(key as (typeof SIDES)[number]) ? tGuests(`sides.${key as (typeof SIDES)[number]}`) : key || t("noSide"));
  const date = (d: Date) =>
    format.dateTime(d, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: event.timezone,
    });

  // One-tap WhatsApp nudges for households that haven't replied: their own link, in their language.
  const languages = eventLanguages(event);
  const tokens = await db.household.findMany({
    where: {
      eventId: event.id,
      deletedAt: null,
      id: { in: stats.pending.map((h) => h.id) },
      phone: { not: null },
    },
    select: {
      id: true,
      name: true,
      phone: true,
      inviteToken: true,
      preferredLanguage: true,
    },
  });
  const nudge = new Map(
    await Promise.all(
      tokens.map(async (h) => {
        const l = householdLocale(h.preferredLanguage, languages);
        const tShare = await getTranslations({ locale: l, namespace: "share" });
        const text = tShare("nudgeMessage", {
          name: h.name,
          title: event.title,
          link: guestUrl(event.slug, languages, l, h.inviteToken),
        });
        return [h.id, `https://wa.me/${whatsappNumber(h.phone!)}?text=${encodeURIComponent(text)}`] as const;
      }),
    ),
  );

  const questions = (
    <QuestionsEditor
      eventId={event.id}
      canEdit={canEdit}
      openRsvp={event.openRsvp}
      functions={data.functions.map((f) => ({ id: f.id, name: f.name }))}
      questions={data.questions.map((q) => ({
        ...q,
        functionId: q.functionId ?? "",
      }))}
    />
  );
  // No guests yet: "everyone has replied" would be untrue. Say what fills this tab; questions can still be set up.
  if (stats.totals.households === 0) {
    return (
      <div className="grid gap-8 *:min-w-0">
        <EmptyState icon={Users} title={t("emptyTitle")} body={t("empty")}>
          <Link href={`/dashboard/events/${event.id}/guests`} className={buttonVariants({ size: "lg" })}>
            {t("addGuests")}
          </Link>
        </EmptyState>
        {questions}
      </div>
    );
  }

  const breakdown = (title: string, rows: Breakdown[], label: (k: string) => string) => (
    <section className={card} aria-labelledby={`b-${title}`}>
      <h3 id={`b-${title}`} className="font-semibold">
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="text-base text-muted-foreground">{t("none")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm sm:text-base">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">{t("group")}</th>
                <th className="py-1 pl-2 sm:pl-3 text-right font-medium">{t("households")}</th>
                <th className="py-1 pl-2 sm:pl-3 text-right font-medium">{t("coming")}</th>
                <th className="py-1 pl-2 sm:pl-3 text-right font-medium">{t("declinedHouseholds")}</th>
                <th className="py-1 pl-2 sm:pl-3 text-right font-medium">{t("pendingHouseholds")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-t">
                  <td className="py-1.5">{label(r.key)}</td>
                  <td className="py-1.5 pl-2 sm:pl-3 text-right tabular-nums">{r.households}</td>
                  <td className="py-1.5 pl-2 sm:pl-3 text-right tabular-nums">{r.coming}</td>
                  <td className="py-1.5 pl-2 sm:pl-3 text-right tabular-nums">{r.declined}</td>
                  <td className="py-1.5 pl-2 sm:pl-3 text-right tabular-nums">{r.pending}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );

  const question = (s: QuestionSummary) => (
    <li key={s.question.id} className="grid gap-2">
      <p className="font-medium">
        {s.question.label}
        <span className="font-normal text-muted-foreground"> · {s.question.functionId ? fnName.get(s.question.functionId) : t("wholeEvent")}</span>
      </p>
      {s.kind === "counts" ? (
        <>
          <ul className="grid gap-1.5">
            {s.counts.map((c) => (
              <li key={c.option} className="grid grid-cols-[minmax(6rem,10rem)_1fr_2.5rem] items-center gap-2 text-base">
                <span className="truncate">{c.option}</span>
                <Bar value={c.count} max={Math.max(...s.counts.map((x) => x.count), 1)} />
                <span className="text-right tabular-nums">{c.count}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{t("answered", { answered: s.answered, total: s.total })}</p>
        </>
      ) : s.answers.length === 0 ? (
        <p className="text-base text-muted-foreground">{t("noAnswers")}</p>
      ) : (
        <ul className="grid max-h-60 gap-1 overflow-y-auto text-base">
          {s.answers.map((a, i) => (
            <li key={i}>
              <span className="text-muted-foreground">
                {a.name} ({a.household}):
              </span>{" "}
              {a.text}
            </li>
          ))}
        </ul>
      )}
    </li>
  );

  return (
    <div className="grid gap-8 *:min-w-0">
      <AutoRefresh seconds={15} label={t("live")} />

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {/* Replies, with a ring showing the share of households that answered. */}
        <div className="flex items-center gap-4 panel p-5">
          <svg viewBox="0 0 36 36" className="size-14 shrink-0 -rotate-90" aria-hidden>
            <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="4" className="stroke-muted" />
            <circle
              cx="18"
              cy="18"
              r="15.5"
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={`${stats.totals.households ? (stats.totals.responded / stats.totals.households) * 100 : 0} 100`}
              className="stroke-primary"
            />
          </svg>
          <div>
            <dt className="text-sm font-medium text-muted-foreground">{t("responded")}</dt>
            <dd className="text-3xl font-semibold tracking-tight tabular-nums">
              {stats.totals.responded}
              <span className="text-xl text-muted-foreground">/{stats.totals.households}</span>
            </dd>
          </div>
        </div>
        {(
          [
            [t("comingTotal"), stats.totals.coming, "text-success"],
            [t("notReplied"), stats.pending.length, "text-foreground"],
          ] as const
        ).map(([label, value, tone]) => (
          <div key={label} className="panel p-5">
            <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
            <dd className={`text-3xl font-semibold tracking-tight tabular-nums ${tone}`}>{value}</dd>
          </div>
        ))}
      </dl>

      <section className="grid gap-3" aria-labelledby="per-function">
        <h2 id="per-function" className="text-lg">
          {t("perFunction")}
        </h2>
        <p className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <span>
            <span className="mr-1 inline-block size-2.5 rounded-full bg-success" />
            {t("attending")}
          </span>
          <span>
            <span className="mr-1 inline-block size-2.5 rounded-full bg-destructive" />
            {t("declined")}
          </span>
          <span>
            <span className="mr-1 inline-block size-2.5 rounded-full bg-muted-foreground/30" />
            {t("pending")}
          </span>
        </p>
        {stats.perFunction.length === 0 && <p className="text-muted-foreground">{t("noFunctions")}</p>}
        <ul className="grid gap-3">
          {stats.perFunction.map((f) => (
            <li key={f.id} className={card}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{f.name}</h3>
                {has.caterer ? (
                  <a href={`/api/events/${event.id}/caterer/${f.id}`} download className={buttonVariants({ variant: "outline", size: "lg" })}>
                    <FileDown aria-hidden /> {t("catererPdf")}
                  </a>
                ) : (
                  // Not in this plan: the button leads to the plans instead of a file.
                  <Link href={`/dashboard/events/${event.id}/plan`} title={t("catererLocked")} className={buttonVariants({ variant: "outline", size: "lg" })}>
                    <Lock aria-hidden /> {t("catererPdf")}
                  </Link>
                )}
              </div>
              <StackedBar {...f} />
              <p className="text-base tabular-nums">
                {t("functionCounts", {
                  attending: f.attending,
                  declined: f.declined,
                  pending: f.pending,
                  invited: f.invited,
                })}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {stats.questions.length > 0 && (
        <section className={card} aria-labelledby="answers">
          <h2 id="answers" className="text-lg">
            {t("answers")}
          </h2>
          <ul className="grid gap-6">{stats.questions.map(question)}</ul>
        </section>
      )}

      {notes.length > 0 && (
        <section className={card} aria-labelledby="notes">
          <div className="grid gap-1">
            <h2 id="notes" className="text-lg">
              {t(event.type === "WEDDING" || event.type === "ENGAGEMENT" ? "blessings" : "notes")} ({notes.length})
            </h2>
            <p className="text-base text-muted-foreground">{t("notesHint")}</p>
          </div>
          <ul className="grid gap-3">
            {notes.map((n) => (
              <li key={n.id} className="grid gap-1 rounded-xl border bg-muted/30 p-3.5">
                <p className="whitespace-pre-line">{n.message}</p>
                <p className="text-base text-muted-foreground">
                  {n.authorName} · {format.dateTime(n.updatedAt, { dateStyle: "medium", timeZone: event.timezone })}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {breakdown(t("bySide"), stats.bySide, sideLabel)}
        {breakdown(t("byTag"), stats.byTag, (k) => k)}
      </div>

      <section className={card} aria-labelledby="pending">
        <h2 id="pending" className="text-lg">
          {t("notRepliedTitle", { count: stats.pending.length })}
        </h2>
        {stats.pending.length === 0 ? (
          <p className="text-base text-muted-foreground">{t("allReplied")}</p>
        ) : (
          <ul className="grid gap-2 text-base">
            {stats.pending.map((h) => {
              const last = lastReminder.get(h.id);
              return (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t pt-2">
                  <span className="grid">
                    <span className="font-medium">{h.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {[h.phone, h.email ?? t("noEmail")].filter(Boolean).join(" · ")}
                      {last && ` · ${t(last.status === "FAILED" ? "reminderFailed" : "reminderSent", { date: date(last.createdAt) })}`}
                    </span>
                  </span>
                  {canEdit && nudge.has(h.id) && (
                    <WhatsappReminder eventId={event.id} householdId={h.id} href={nudge.get(h.id)!} label={t("nudge")} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <RemindersPanel
        eventId={event.id}
        emailLock={has.reminders ? undefined : <FeatureLock eventId={event.id} plan={event.plan} feature="reminders" compact />}
        canEdit={canEdit}
        hasDeadline={!!event.rsvpDeadline}
        closed={rsvpClosed(event.rsvpDeadline)}
        days={readReminderDays(event.reminderDays)}
        scheduled={event.reminderDays !== null}
        pendingWithEmail={stats.pending.filter((h) => h.email).length}
        pendingWithoutEmail={stats.pending.filter((h) => !h.email).length}
        published={event.status === "PUBLISHED"}
        whatsapp={stats.pending.filter((h) => nudge.has(h.id) && !remindedToday.has(h.id)).map((h) => ({ id: h.id, name: h.name, href: nudge.get(h.id)! }))}
        log={{
          sent: reminders.filter((m) => m.status === "SENT" || m.status === "DELIVERED" || m.status === "READ").length,
          failed: reminders.filter((m) => m.status === "FAILED").length,
          queued: reminders.filter((m) => m.status === "QUEUED").length,
          recentFailures: reminders
            .filter((m) => m.status === "FAILED")
            .slice(0, 5)
            .map((m) => ({
              to: m.to,
              at: date(m.createdAt),
              error: m.error ?? "",
            })),
        }}
      />

      {questions}
    </div>
  );
}
