import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StatusBadge } from "@/components/status-badge";
import { ClientMessages } from "@/i18n/client-messages";
import { prototypeMode } from "@/lib/flags";
import { guestPath, missingGuestInfo, readGuestPage } from "@/lib/guest-page";
import { db } from "@/server/db";
import { requireEventAccess } from "@/server/access";
import { eventLanguages, previewKey } from "@/server/guest";
import { paymentsEnabled } from "@/server/paymentslk";
import { GettingStartedBar, loadSteps } from "./getting-started";
import { OffOverview } from "./off-overview";
import { PublishControls } from "./publish-controls";
import { planInfo } from "@/server/settings";
import { EventTabs } from "./tabs";

// Tabs are titled "Guests · {event name} · Lotus & Lamp": each page gives its own name, this adds the event's.
export async function generateMetadata({ params }: LayoutProps<"/dashboard/events/[eventId]">): Promise<Metadata> {
  const { eventId } = await params;
  const [{ event }, t] = await Promise.all([requireEventAccess(eventId), getTranslations("app")]);
  return { title: { default: event.title, template: `%s · ${event.title} · ${t("name")}` } };
}

export default async function EventLayout({ children, params }: LayoutProps<"/dashboard/events/[eventId]">) {
  const { eventId } = await params;
  const { event, role } = await requireEventAccess(eventId);
  const t = await getTranslations();
  const steps = await loadSteps(event);
  // Asked about before publishing: what guests look for that is still empty.
  const missing = event.status === "DRAFT" ? missingGuestInfo(readGuestPage(event.page), await db.function.findMany({ where: { eventId: event.id }, select: { dressCode: true } })) : [];

  return (
    // The card designer wants the room: with it on the page, the header above tightens up (group-has-… below).
    <div className="group/event grid grid-cols-[minmax(0,1fr)] gap-4 has-[[data-designer]]:gap-2.5">
      <Link href="/dashboard/events" className="tap flex w-fit items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground group-has-[[data-designer]]/event:hidden">
        <ChevronLeft className="size-4" aria-hidden /> {t("event.allEvents")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-4xl group-has-[[data-designer]]/event:text-2xl">{event.title}</h1>
          <p className="mt-1 flex items-center gap-2 text-base text-muted-foreground">
            {t(`events.types.${event.type}`)}
            <StatusBadge status={event.status} label={t(`events.status.${event.status}`)} />
          </p>
        </div>
        {event.status !== "ARCHIVED" && (
          <ClientMessages namespaces={["event"]}>
          <PublishControls
            eventId={event.id}
            slug={event.slug}
            hasGuests={steps.households > 0}
            missing={missing}
            published={event.status === "PUBLISHED"}
            canPublish={role !== "HELPER"}
            needsPlan={event.plan === "FREE" && paymentsEnabled()}
            planFrom={(await planInfo()).ESSENTIAL.LKR.toLocaleString("en-LK")}
            previewUrl={`${guestPath(event.slug, eventLanguages(event)[0], eventLanguages(event))}?preview=${previewKey(event.id)}&replay`} // replay: hosts see the entrance every time
          />
          </ClientMessages>
        )}
      </div>
      <ClientMessages namespaces={["event"]}>
        <EventTabs eventId={event.id} canManage={role !== "HELPER"} messaging={!prototypeMode()} />
      </ClientMessages>
      {role !== "HELPER" && steps.next && (
        <OffOverview eventId={event.id}>
          <GettingStartedBar steps={steps} />
        </OffOverview>
      )}
      <div className="pt-2 group-has-[[data-designer]]/event:pt-0">{children}</div>
    </div>
  );
}
