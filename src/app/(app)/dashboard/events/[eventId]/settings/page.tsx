import { FeatureLock } from "@/components/feature-lock";
import { eventHas } from "@/server/features";
import { utcToZoned } from "@/lib/datetime";
import { CEREMONY_TYPES } from "@/lib/events";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { changeSlug, deleteEvent, renameEvent, setCeremony, setDailySummary, setEventPassword, setRsvpDeadline } from "../../actions";
import { createCohostInvite, removeMember } from "../../member-actions";
import { DeleteEventButton, EventSettingsForm, PeoplePanel } from "./forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("event.tabs", "settings");

export default async function EventSettingsPage({ params }: PageProps<"/dashboard/events/[eventId]/settings">) {
  const { eventId } = await params;
  const { event, role, userId } = await requireEventAccess(eventId, "COHOST");
  const id = event.id;
  const members = await db.eventMember.findMany({
    where: { eventId: id, user: { deletedAt: null } },
    orderBy: [{ createdAt: "asc" }],
    select: { id: true, role: true, userId: true, user: { select: { name: true, email: true } } },
  });

  return (
    <div className="grid w-full gap-5">
      <EventSettingsForm
        initial={{
          title: event.title,
          slug: event.slug,
          ceremony: event.ceremony ?? "",
          rsvpDeadline: event.rsvpDeadline ? utcToZoned(event.rsvpDeadline, event.timezone).slice(0, 10) : "",
          dailySummary: event.dailySummary,
        }}
        hasPassword={!!event.passwordHash}
        showCeremony={CEREMONY_TYPES.includes(event.type)}
        actions={{
          title: renameEvent.bind(null, id),
          slug: changeSlug.bind(null, id),
          ceremony: setCeremony.bind(null, id),
          password: setEventPassword.bind(null, id),
          rsvpDeadline: setRsvpDeadline.bind(null, id),
          dailySummary: setDailySummary.bind(null, id),
        }}
      />
      <PeoplePanel
        members={members.map((m) => ({ id: m.id, name: m.user.name ?? "", email: m.user.email, role: m.role, you: m.userId === userId }))}
        canManage={role === "OWNER"}
        invite={createCohostInvite.bind(null, id)}
        inviteLock={(await eventHas(event.plan, "cohosts")) ? undefined : <FeatureLock eventId={event.id} plan={event.plan} feature="cohosts" compact />}
        remove={removeMember.bind(null, id)}
      />
      {role === "OWNER" && <DeleteEventButton action={deleteEvent.bind(null, id)} title={event.title} />}
    </div>
  );
}
