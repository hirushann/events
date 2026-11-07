import { getFormatter, getTranslations } from "next-intl/server";
import { Card, CardContent } from "@/components/ui/card";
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
      <Card>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-muted-foreground">{t("guestPage")}</p>
            <p className="font-medium break-all">/e/{event.slug}</p>
          </div>
          <div>
            <p className="text-muted-foreground">{t("deadline")}</p>
            <p className="font-medium">
              {event.rsvpDeadline ? format.dateTime(event.rsvpDeadline, { dateStyle: "medium", timeZone: tz }) : t("noDeadline")}
            </p>
          </div>
          <div>
            <p className="mb-1 text-muted-foreground">{t("rsvps")}</p>
            <RsvpBar {...progress} />
          </div>
        </CardContent>
      </Card>
      <ClientMessages namespaces={["functions"]}>
        <FunctionsEditor eventId={event.id} functions={rows} canEdit={role !== "HELPER"} />
      </ClientMessages>
    </div>
  );
}
