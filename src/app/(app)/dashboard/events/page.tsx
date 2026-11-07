import { Plus } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { daysUntil } from "@/lib/datetime";
import { requireUserId } from "@/server/access";
import { db } from "@/server/db";
import { rsvpProgress } from "@/server/events";
import { RsvpBar } from "./rsvp-bar";

const STEPS = ["design", "share", "rsvp", "manage"] as const;

export default async function EventsPage() {
  const userId = await requireUserId();
  const [t, format] = await Promise.all([getTranslations(), getFormatter()]);

  // Listing is scoped by membership; opening an event goes through requireEventAccess.
  const events = await db.event.findMany({
    where: { deletedAt: null, members: { some: { userId } } },
    orderBy: { createdAt: "desc" },
    include: { functions: { orderBy: { startsAt: "asc" }, take: 1, select: { startsAt: true } } },
  });
  const progress = await Promise.all(events.map((e) => rsvpProgress(e.id)));

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t("nav.events")}</h1>
        <Link href="/dashboard/events/new" className={buttonVariants({ size: "lg" })}>
          <Plus aria-hidden /> {t("events.new")}
        </Link>
      </div>

      {events.length === 0 ? (
        <Card className="mt-8 max-w-2xl">
          <CardHeader>
            <CardTitle className="text-xl">{t("onboarding.welcomeTitle")}</CardTitle>
            <CardDescription>{t("onboarding.welcomeBody")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <ol className="grid gap-3 sm:grid-cols-2">
              {STEPS.map((key, i) => (
                <li key={key} className="flex gap-3 text-sm">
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
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((event, i) => {
            const startsAt = event.functions[0]?.startsAt;
            const days = startsAt && daysUntil(startsAt, event.timezone);
            return (
              <li key={event.id}>
                <Link href={`/dashboard/events/${event.id}`} className="block rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                  <Card className="h-full transition-colors hover:bg-muted/50">
                    <CardHeader>
                      <CardTitle>{event.title}</CardTitle>
                      <CardDescription>{t(`events.types.${event.type}`)}</CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-3 text-sm">
                      {startsAt ? (
                        <p className="flex flex-wrap justify-between gap-2">
                          <span>{format.dateTime(startsAt, { dateStyle: "medium", timeZone: event.timezone })}</span>
                          <span className="font-medium">
                            {days! >= 0 ? t("events.daysToGo", { count: days }) : t("events.daysAgo", { count: -days! })}
                          </span>
                        </p>
                      ) : (
                        <p className="text-muted-foreground">{t("events.noDate")}</p>
                      )}
                      <RsvpBar {...progress[i]} />
                    </CardContent>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
