import { getFormatter, getTranslations } from "next-intl/server";
import { utcToZoned } from "@/lib/datetime";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { rsvpProgress } from "@/server/events";
import { RsvpBar } from "../rsvp-bar";
import { ClientMessages } from "@/i18n/client-messages";
import { FunctionsEditor, type FunctionRow } from "./functions-editor";
import { GettingStarted } from "./getting-started";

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
  const local = (d: Date | null) => (d ? utcToZoned(d, tz) : "");

  const rows: FunctionRow[] = functions.map((f) => ({
    id: f.id,
    when: format.dateTimeRange(f.startsAt, f.endsAt ?? f.startsAt, { dateStyle: "medium", timeStyle: "short", timeZone: tz }),
    auspicious: f.auspiciousAt && format.dateTime(f.auspiciousAt, { timeStyle: "short", timeZone: tz }),
    values: {
      name: f.name,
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

  return (
    <div className="grid gap-8">
      {role !== "HELPER" && <GettingStarted event={event} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid content-start gap-1 rounded-2xl border bg-card p-5">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("guestPage")}</p>
          <a href={`/e/${event.slug}`} target="_blank" rel="noopener" className="font-medium break-all text-primary underline-offset-4 hover:underline">
            /e/{event.slug}
          </a>
        </div>
        <div className="grid content-start gap-1 rounded-2xl border bg-card p-5">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("deadline")}</p>
          <p className="font-heading text-2xl font-semibold">
            {event.rsvpDeadline ? format.dateTime(event.rsvpDeadline, { dateStyle: "medium", timeZone: tz }) : t("noDeadline")}
          </p>
        </div>
        <div className="grid content-start gap-2 rounded-2xl border bg-card p-5">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("rsvps")}</p>
          <p className="font-heading text-2xl font-semibold">
            {progress.responded}
            <span className="text-base text-muted-foreground"> / {progress.total}</span>
          </p>
          <RsvpBar {...progress} />
        </div>
      </div>
      <ClientMessages namespaces={["functions"]}>
        <FunctionsEditor eventId={event.id} functions={rows} canEdit={role !== "HELPER"} />
      </ClientMessages>
    </div>
  );
}
