import type { Metadata } from "next";
import { Armchair, ArrowRight, ArrowUpRight, CalendarClock, CircleCheck, Hourglass, Lock, MessageCircle, Palette, Send, Users } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { CopyButton } from "@/components/copy-button";
import { StatTile } from "@/components/stat-tile";
import { Button, buttonVariants } from "@/components/ui/button";
import { readFunctionNames } from "@/lib/guest-page";
import { listTotals } from "@/lib/guests";
import { daysUntil, utcToZoned } from "@/lib/datetime";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { rsvpProgress } from "@/server/events";
import { eventLanguages, guestUrl } from "@/server/guest";
import { RsvpBar } from "../rsvp-bar";
import { ClientMessages } from "@/i18n/client-messages";
import { FunctionsEditor, type FunctionRow } from "./functions-editor";
import { GettingStarted } from "./getting-started";

// Same segment as the event layout, so its title template does not reach this page: build the whole title here.
export async function generateMetadata({ params }: PageProps<"/dashboard/events/[eventId]">): Promise<Metadata> {
  const { eventId } = await params;
  const [{ event }, t] = await Promise.all([requireEventAccess(eventId), getTranslations()]);
  return { title: { absolute: `${t("event.tabs.overview")} · ${event.title} · ${t("app.name")}` } };
}

export default async function EventOverviewPage({ params }: PageProps<"/dashboard/events/[eventId]">) {
  const { eventId } = await params;
  const { event, role } = await requireEventAccess(eventId);
  const [t, format, functions, progress] = await Promise.all([
    getTranslations("event"),
    getFormatter(),
    db.function.findMany({ where: { eventId: event.id }, orderBy: [{ sortOrder: "asc" }, { startsAt: "asc" }] }),
    rsvpProgress(event.id),
  ]);
  const tz = event.timezone;
  const published = event.status === "PUBLISHED";
  const totals = listTotals(
    (await db.household.findMany({ where: { eventId: event.id, deletedAt: null }, select: { seatCap: true, plusOne: true } })).map((h) => ({ ...h, members: [] })),
  );
  // The link hosts hand out, with the WhatsApp text in the event's first language (guests read it, not the host).
  const languages = eventLanguages(event);
  const link = guestUrl(event.slug, languages, languages[0]);
  const shareText = (await getTranslations({ locale: languages[0], namespace: "share" }))("message", { title: event.title, link });
  const local = (d: Date | null) => (d ? utcToZoned(d, tz) : "");

  const rows: FunctionRow[] = functions.map((f) => ({
    id: f.id,
    when: format.dateTimeRange(f.startsAt, f.endsAt ?? f.startsAt, { dateStyle: "medium", timeStyle: "short", timeZone: tz }),
    auspicious: f.auspiciousAt && format.dateTime(f.auspiciousAt, { timeStyle: "short", timeZone: tz }),
    values: {
      name: f.name,
      nameSi: readFunctionNames(f.translations).si ?? "",
      nameTa: readFunctionNames(f.translations).ta ?? "",
      startsAt: local(f.startsAt),
      endsAt: local(f.endsAt),
      auspiciousAt: local(f.auspiciousAt),
      venueName: f.venueName ?? "",
      venueAddress: f.venueAddress ?? "",
      mapUrl: f.mapUrl ?? "",
      dressCode: f.dressCode ?? "",
      notes: f.notes ?? "",
    },
  }));

  const base = `/dashboard/events/${event.id}`;
  const first = functions[0]?.startsAt;
  const days = first ? daysUntil(first, tz) : null;
  const actions = [
    { key: "design", href: `${base}/design`, icon: Palette },
    { key: "guests", href: `${base}/guests`, icon: Users },
    { key: "share", href: `${base}/share`, icon: Send },
    { key: "seating", href: `${base}/seating`, icon: Armchair },
  ] as const;

  return (
    <div className="grid gap-8">
      {role !== "HELPER" && <GettingStarted event={event} />}

      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          icon={CalendarClock}
          label={t(days !== null && days < 0 ? "stats.daysAgo" : "stats.daysToGo")}
          value={days === null ? "–" : Math.abs(days)}
          note={first ? format.dateTime(first, { dateStyle: "medium", timeZone: tz }) : t("stats.noDate")}
        />
        <StatTile icon={Users} label={t("stats.invited")} value={progress.total} note={t("stats.invitedNote", { households: totals.households, seats: totals.seats })} />
        <StatTile
          icon={CircleCheck}
          label={t("stats.attending")}
          value={progress.attending}
          note={progress.total ? t("stats.ofInvited", { percent: Math.round((progress.attending / progress.total) * 100) }) : undefined}
        />
        <StatTile
          icon={Hourglass}
          label={t("stats.awaiting")}
          value={progress.total - progress.responded}
          note={event.rsvpDeadline ? t("stats.replyBy", { date: format.dateTime(event.rsvpDeadline, { dateStyle: "medium", timeZone: tz }) }) : t("noDeadline")}
        />
      </dl>

      <div className="grid gap-4 rounded-2xl border bg-card p-5 shadow-xs">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="grid min-w-0 gap-1.5">
            <p className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">{t("guestPage")}</p>
            <p className="rounded-xl border bg-muted/40 px-3.5 py-2.5 font-medium break-all">{link}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {published ? (
              <>
                <CopyButton text={link} label={t("guestPage")} copy={t("copyLink")} copied={t("copied")} />
                <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}>
                  <MessageCircle aria-hidden /> {t("shareWhatsapp")}
                </a>
              </>
            ) : (
              // A draft's link shows "not ready yet", so there is nothing to share until it is published.
              <Button variant="outline" size="lg" disabled>
                <Lock aria-hidden /> {t("publishFirst")}
              </Button>
            )}
            <a href={link} target="_blank" rel="noopener" className={buttonVariants({ variant: "ghost", size: "lg" })}>
              {t("openGuestPage")} <ArrowUpRight aria-hidden />
            </a>
          </div>
        </div>
        <RsvpBar {...progress} />
      </div>

      <section className="grid gap-3" aria-labelledby="quick-actions">
        <h2 id="quick-actions" className="text-lg font-semibold">
          {t("quick.title")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {actions.map(({ key, href, icon: Icon }) => (
            <li key={key}>
              <Link
                href={href}
                className="group flex h-full items-start gap-3 rounded-2xl border bg-card p-4 shadow-xs transition-all outline-none hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/8 text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="grid min-w-0 gap-0.5">
                  <span className="flex items-center gap-1 font-semibold">
                    {t(`quick.${key}.title`)}
                    <ArrowRight className="size-4 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden />
                  </span>
                  <span className="text-base text-muted-foreground">{t(`quick.${key}.body`)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ClientMessages namespaces={["functions"]}>
        <FunctionsEditor eventId={event.id} functions={rows} canEdit={role !== "HELPER"} languages={languages} />
      </ClientMessages>
    </div>
  );
}
