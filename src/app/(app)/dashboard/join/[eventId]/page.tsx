import { UserPlus } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { requireUserId } from "@/server/access";
import { validCohostInvite } from "@/server/cohost";
import { db } from "@/server/db";
import { acceptCohostInvite } from "../../events/member-actions";
import { JoinButton } from "./join-button";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("nav", "events");

/** Landing page of a co-host invite link: shows which event it is and asks before joining. */
export default async function JoinEventPage({ params, searchParams }: PageProps<"/dashboard/join/[eventId]">) {
  const { eventId } = await params;
  const { k } = await searchParams;
  const userId = await requireUserId();
  const t = await getTranslations("eventSettings.people");
  const found = await db.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: { id: true, title: true, inviteVersion: true, members: { where: { userId }, select: { id: true } } },
  });
  const event = found && validCohostInvite(found, k) ? found : null;

  if (!event) {
    return (
      <EmptyState icon={UserPlus} title={t("joinInvalidTitle")} body={t("joinInvalid")}>
        <Link href="/dashboard/events" className={buttonVariants({ size: "lg" })}>{t("toEvents")}</Link>
      </EmptyState>
    );
  }
  if (event.members.length) {
    return (
      <EmptyState icon={UserPlus} title={event.title} body={t("alreadyMember")}>
        <Link href={`/dashboard/events/${event.id}`} className={buttonVariants({ size: "lg" })}>{t("openEvent")}</Link>
      </EmptyState>
    );
  }
  return (
    <EmptyState icon={UserPlus} title={t("joinTitle", { title: event.title })} body={t("joinBody")}>
      <JoinButton action={acceptCohostInvite.bind(null, event.id, k)} label={t("join")} />
    </EmptyState>
  );
}
