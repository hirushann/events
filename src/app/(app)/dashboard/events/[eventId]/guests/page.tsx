import { FeatureLock } from "@/components/feature-lock";
import { getTranslations } from "next-intl/server";
import { prototypeMode } from "@/lib/flags";
import { hasReplied, householdStatus, inviteStage } from "@/lib/guests";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { eventLanguages, guestUrl, householdLocale } from "@/server/guest";
import { GuestList, type HouseholdRow } from "./guest-list";
import { pageTitle } from "@/lib/page-title";
import Link from "next/link";
import { hasFeature, householdLimit, PAID_PLANS } from "@/lib/plans";
import { paymentsEnabled } from "@/server/paymentslk";
import { planInfo } from "@/server/settings";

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
      {paymentsEnabled() && <PlanUsage eventId={event.id} plan={event.plan} count={rows.length} canChange={role !== "HELPER"} />}
      <GuestList eventId={event.id} households={rows} functions={functions} canEdit={role !== "HELPER"} messaging={!prototypeMode()} importLock={hasFeature(event.plan, "import", await planInfo()) ? undefined : <FeatureLock eventId={event.id} plan={event.plan} feature="import" compact />} />
    </>
  );
}

/**
 * How many invitations the plan covers and how many are used, so the limit is never a surprise. A free event can
 * build its whole list; publishing needs a plan that fits it.
 */
async function PlanUsage({ eventId, plan, count, canChange }: { eventId: string; plan: (typeof PAID_PLANS)[number] | "FREE"; count: number; canChange: boolean }) {
  const t = await getTranslations("guests.usage");
  const tp = await getTranslations("plans");
  const info = await planInfo();
  const limit = householdLimit(plan, info);
  const near = limit !== null && count >= limit * 0.8;
  const text =
    plan === "FREE"
      ? t("free", { count, price: info.ESSENTIAL.LKR.toLocaleString("en-LK"), households: info.ESSENTIAL.households ?? 0 })
      : limit === null
        ? t("unlimited", { count, plan: tp(`names.${plan}`) })
        : t("limited", { count, limit, plan: tp(`names.${plan}`) });
  return (
    <p className={near ? "rounded-xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-base" : "text-sm text-muted-foreground"}>
      {text}{" "}
      {canChange && (plan === "FREE" || near) && (
        <Link href={`/dashboard/events/${eventId}/plan`} className="font-medium text-primary underline underline-offset-4">
          {t(plan === "FREE" ? "choose" : "upgrade")}
        </Link>
      )}
    </p>
  );
}
