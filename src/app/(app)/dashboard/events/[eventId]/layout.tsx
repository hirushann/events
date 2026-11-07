import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ClientMessages } from "@/i18n/client-messages";
import { prototypeMode } from "@/lib/flags";
import { guestPath } from "@/lib/guest-page";
import { requireEventAccess } from "@/server/access";
import { eventLanguages, previewKey } from "@/server/guest";
import { PublishControls } from "./publish-controls";
import { EventTabs } from "./tabs";

export default async function EventLayout({ children, params }: LayoutProps<"/dashboard/events/[eventId]">) {
  const { eventId } = await params;
  const { event, role } = await requireEventAccess(eventId);
  const t = await getTranslations();

  return (
    <div className="grid gap-4">
      <Link href="/dashboard/events" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> {t("event.allEvents")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{event.title}</h1>
          <p className="text-sm text-muted-foreground">
            {t(`events.types.${event.type}`)} · {t(`events.status.${event.status}`)}
          </p>
        </div>
        {event.status !== "ARCHIVED" && (
          <ClientMessages namespaces={["event"]}>
          <PublishControls
            eventId={event.id}
            published={event.status === "PUBLISHED"}
            canPublish={role !== "HELPER"}
            previewUrl={`${guestPath(event.slug, eventLanguages(event)[0], eventLanguages(event))}?preview=${previewKey(event.id)}`}
          />
          </ClientMessages>
        )}
      </div>
      <ClientMessages namespaces={["event"]}>
        <EventTabs eventId={event.id} canManage={role !== "HELPER"} messaging={!prototypeMode()} />
      </ClientMessages>
      <div className="pt-2">{children}</div>
    </div>
  );
}
