import { fontsUsed } from "@/lib/design/render-html";
import { CalendarClock, CalendarDays, CalendarHeart, MailCheck, Plus, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { DesignThumb } from "@/components/design-thumb";
import { StatTile } from "@/components/stat-tile";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { fontsCssUrl } from "@/lib/design/schema";
import { daysUntil } from "@/lib/datetime";
import { redirect } from "next/navigation";
import { requireUserId } from "@/server/access";
import { isPlatformAdmin } from "@/server/admin";
import { db } from "@/server/db";
import { loadEventDesign } from "@/server/designs";
import { rsvpProgress } from "@/server/events";
import { RsvpBar } from "./rsvp-bar";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("nav", "events");

const STEPS = ["design", "share", "rsvp", "manage"] as const;

export default async function EventsPage() {
  const userId = await requireUserId();
  // Sign-in lands here. A platform admin's home is the admin area; they don't keep a list of their own events.
  if (await isPlatformAdmin()) redirect("/dashboard/admin");
  const [t, format] = await Promise.all([getTranslations(), getFormatter()]);

  // Listing is scoped by membership; opening an event goes through requireEventAccess.
  const events = await db.event.findMany({
    where: { deletedAt: null, members: { some: { userId } } },
    orderBy: { createdAt: "desc" },
    include: { functions: { orderBy: { startsAt: "asc" }, take: 1, select: { startsAt: true } } },
  });
  const [progress, cards] = await Promise.all([
    Promise.all(events.map((e) => rsvpProgress(e.id))),
    Promise.all(events.map((e) => loadEventDesign(e))), // each event's invitation card, as its cover
  ]);

  const sum = (key: "total" | "responded") => progress.reduce((n, p) => n + p[key], 0);
  // The soonest function still ahead, across all events.
  const next = events
    .flatMap((e) => (e.functions[0] ? [{ days: daysUntil(e.functions[0].startsAt, e.timezone), title: e.title }] : []))
    .filter((e) => e.days >= 0)
    .sort((a, b) => a.days - b.days)[0];

  return (
    <>
      {/* Only the fonts these cards use. */}
      {cards.some(Boolean) && <link rel="stylesheet" href={fontsCssUrl(cards.flatMap((c) => (c ? fontsUsed(c.design) : [])))} precedence="default" />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1">
          <h1 className="text-4xl">{t("nav.events")}</h1>
          <p className="text-muted-foreground">{t("events.subtitle")}</p>
        </div>
        <Link href="/dashboard/events/new" className={buttonVariants({ size: "lg", className: "md:hidden" })}>
          <Plus aria-hidden /> {t("events.new")}
        </Link>
      </div>

      {events.length > 0 && (
        <dl className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatTile icon={CalendarHeart} label={t("events.summary.events")} value={events.length} />
          <StatTile icon={Users} label={t("events.summary.guests")} value={sum("total")} />
          <StatTile icon={MailCheck} label={t("events.summary.replies")} value={sum("responded")} />
          <StatTile icon={CalendarClock} label={t("events.summary.next")} value={next ? next.days : "–"} note={next ? t("events.summary.nextNamed", { title: next.title }) : t("events.summary.none")} />
        </dl>
      )}

      {events.length === 0 ? (
        <Card className="mt-8 max-w-2xl">
          <CardHeader>
            <CardTitle className="text-xl">{t("onboarding.welcomeTitle")}</CardTitle>
            <CardDescription>{t("onboarding.welcomeBody")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <ol className="grid gap-3 sm:grid-cols-2">
              {STEPS.map((key, i) => (
                <li key={key} className="flex gap-3 text-base">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted font-medium">{i + 1}</span>
                  <span>
                    <span className="font-medium">{t(`marketing.steps.${key}.title`)}</span>
                    <span className="block text-muted-foreground">{t(`marketing.steps.${key}.body`)}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-3">
              <Link href="/dashboard/events/new" className={buttonVariants({ size: "lg" })}>
                <Plus aria-hidden /> {t("onboarding.start")}
              </Link>
              <Link href="/dashboard/templates" className={buttonVariants({ size: "lg", variant: "outline" })}>
                {t("onboarding.browseTemplates")}
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((event, i) => {
            const startsAt = event.functions[0]?.startsAt;
            const days = startsAt && daysUntil(startsAt, event.timezone);
            const card = cards[i];
            return (
              <li key={event.id} className="group relative">
                  <Card className="panel-link h-full gap-0 py-0">
                    {/* The invitation itself, on a paper ground; an empty event shows a quiet placeholder. */}
                    <div className="relative grid h-48 place-items-center overflow-hidden border-b bg-muted">
                      {card ? (
                        <div className="translate-y-6 rotate-[-2deg] shadow-raised transition-transform duration-500 ease-brand group-hover:translate-y-4 group-hover:rotate-0">
                          <DesignThumb design={card.design} data={card.data} width={150} />
                        </div>
                      ) : (
                        <CalendarDays className="size-8 text-muted-foreground/50" aria-hidden />
                      )}
                      <StatusBadge status={event.status} label={t(`events.status.${event.status}`)} className="absolute top-3 left-3 bg-card" />
                    </div>
                    <CardHeader className="pt-4">
                      <CardTitle className="line-clamp-2 text-lg leading-tight break-words">
                        {/* The title is the card's link: its ::after covers the whole card, under the button below. */}
                        <Link href={`/dashboard/events/${event.id}`} className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
                          {event.title}
                        </Link>
                      </CardTitle>
                      <CardDescription>{t(`events.types.${event.type}`)}</CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-3 pt-3 pb-5 text-base">
                      {startsAt ? (
                        <p className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-muted-foreground">{format.dateTime(startsAt, { dateStyle: "medium", timeZone: event.timezone })}</span>
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">
                            {days! >= 0 ? t("events.daysToGo", { count: days }) : t("events.daysAgo", { count: -days! })}
                          </span>
                        </p>
                      ) : (
                        <p className="text-muted-foreground">{t("events.noDate")}</p>
                      )}
                      {progress[i].total > 0 ? (
                        <RsvpBar {...progress[i]} />
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm text-muted-foreground">{t("events.noGuests")}</span>
                          <Link href={`/dashboard/events/${event.id}/guests`} className={buttonVariants({ variant: "outline", size: "sm", className: "relative z-10" })}>
                            <UserPlus aria-hidden /> {t("events.addGuests")}
                          </Link>
                        </div>
                      )}
                    </CardContent>
                  </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
