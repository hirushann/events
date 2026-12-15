import { getTranslations } from "next-intl/server";
import { prototypeMode } from "@/lib/flags";
import { hasReplied, householdStatus, inviteStage } from "@/lib/guests";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { eventLanguages, guestUrl, householdLocale } from "@/server/guest";
import { GuestList, type HouseholdRow } from "./guest-list";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("event.tabs", "guests");

export default async function GuestsPage({ params }: PageProps<"/dashboard/events/[eventId]/guests">) {
  const { eventId } = await params;
  const { event, role } = await requireEventAccess(eventId);
  const languages = eventLanguages(event);

  const [functions, households] = await Promise.all([
    db.function.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.household.findMany({
      where: { eventId: event.id, deletedAt: null },
      orderBy: { name: "asc" },
      include: {
        invitations: { select: { functionId: true } },
        // Latest WhatsApp/SMS message (not our chat replies) for the status column.
        messages: { where: { channel: { in: ["WHATSAPP", "SMS"] }, kind: { not: "wa:reply" } }, orderBy: { createdAt: "desc" }, take: 1, select: { channel: true, status: true } },
        guests: {
          where: { deletedAt: null },
          orderBy: { sortOrder: "asc" },
          select: { id: true, name: true, rsvps: { select: { functionId: true, status: true } } },
        },
      },
    }),
  ]);

  const rows: HouseholdRow[] = households.map((h) => {
    const functionIds = h.invitations.map((i) => i.functionId);
    const rsvp = householdStatus(h.guests, functionIds);
    return {
      id: h.id,
      name: h.name,
      phone: h.phone ?? "",
      email: h.email ?? "",
      side: h.side ?? "",
      tags: Array.isArray(h.tags) ? (h.tags as string[]) : [],
      seatCap: h.seatCap,
      plusOne: h.plusOne,
      selfAdded: h.selfAdded,
      optedOut: !!h.optedOutAt,
      message: h.messages[0] ?? null,
      functionIds,
      members: h.guests.map((g) => ({ id: g.id, name: g.name })),
      ...rsvp,
      stage: inviteStage({ sentAt: h.sentAt, openedAt: h.openedAt, replied: hasReplied(rsvp.status) }),
      url: guestUrl(event.slug, languages, householdLocale(h.preferredLanguage, languages), h.inviteToken),
      updatedAt: h.updatedAt.getTime(),
    };
  });

  return (
    <>
      {/* The list has no visible title of its own: name the section for the heading outline (h1 is the event). */}
      <h2 className="sr-only">{(await getTranslations("event.tabs"))("guests")}</h2>
      <GuestList eventId={event.id} households={rows} functions={functions} canEdit={role !== "HELPER"} messaging={!prototypeMode()} />
    </>
  );
}
