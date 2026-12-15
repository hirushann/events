import QRCode from "qrcode";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { hasReplied, householdStatus, inviteStage } from "@/lib/guests";
import { eventLanguages, guestUrl, householdLocale } from "@/server/guest";
import { SharePanel } from "./share-panel";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("event.tabs", "share");

export default async function SharePage({ params }: PageProps<"/dashboard/events/[eventId]/share">) {
  const { eventId } = await params;
  const { event, role } = await requireEventAccess(eventId);
  const languages = eventLanguages(event);
  const link = (l: Locale) => guestUrl(event.slug, languages, l);

  const [households, qr, tLang] = await Promise.all([
    db.household.findMany({
      where: { eventId: event.id, deletedAt: null },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        inviteToken: true,
        phone: true,
        preferredLanguage: true,
        sentAt: true,
        openedAt: true,
        invitations: { select: { functionId: true } },
        guests: { where: { deletedAt: null }, select: { rsvps: { select: { functionId: true, status: true } } } },
      },
    }),
    QRCode.toDataURL(link(languages[0]), { width: 1024, margin: 2, errorCorrectionLevel: "M" }),
    getTranslations("languages"),
  ]);

  // WhatsApp texts in each of the event's languages (they're read by guests, not the host).
  const messages = Object.fromEntries(
    await Promise.all(
      languages.map(async (l) => {
        const t = await getTranslations({ locale: l, namespace: "share" });
        return [l, { name: tLang(l), link: link(l), text: t("message", { title: event.title, link: link(l) }) }] as const;
      }),
    ),
  );
  const personal = await Promise.all(
    households.map(async (h) => {
      const l = householdLocale(h.preferredLanguage, languages);
      const t = await getTranslations({ locale: l, namespace: "share" });
      const url = guestUrl(event.slug, languages, l, h.inviteToken);
      const replied = hasReplied(householdStatus(h.guests, h.invitations.map((i) => i.functionId)).status);
      return {
        id: h.id,
        name: h.name,
        phone: h.phone,
        url,
        text: t("personalMessage", { name: h.name, title: event.title, link: url }),
        stage: inviteStage({ sentAt: h.sentAt, openedAt: h.openedAt, replied }),
      };
    }),
  );

  const tShare = await getTranslations("share");
  return (
    <>
      {event.status !== "PUBLISHED" && (
        <p role="note" className="mx-auto mb-6 max-w-4xl rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          {tShare("draftNote")}
        </p>
      )}
      <SharePanel
      slug={event.slug}
      languages={languages}
      messages={messages}
      qr={qr}
      households={personal}
      isProtected={!!event.passwordHash}
      openRsvp={event.openRsvp}
      eventId={event.id}
      published={event.status === "PUBLISHED"}
      canEdit={role !== "HELPER"}
      />
    </>
  );
}
