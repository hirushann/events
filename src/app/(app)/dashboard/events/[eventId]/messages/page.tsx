import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { prototypeMode } from "@/lib/flags";
import { CREDIT_COST, CREDIT_PACKS, readSchedule } from "@/lib/messaging";
import { requireEventAccess } from "@/server/access";
import { whatsappAccount } from "@/server/channels";
import { db } from "@/server/db";
import { smsProvider } from "@/server/sms";
import { CreditPacks, ScheduleForm } from "./forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("event.tabs", "messages");

const STATUS_STYLE: Record<string, string> = {
  QUEUED: "bg-muted text-muted-foreground",
  SENT: "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100",
  DELIVERED: "bg-indigo-100 text-indigo-900 dark:bg-indigo-900/40 dark:text-indigo-100",
  READ: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100",
  FAILED: "bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-100",
};

export default async function MessagesPage({ params }: PageProps<"/dashboard/events/[eventId]/messages">) {
  if (prototypeMode()) notFound(); // WhatsApp/SMS and credits are off in prototype mode
  const { eventId } = await params;
  const { event, role } = await requireEventAccess(eventId);
  const canEdit = role !== "HELPER";
  const [t, format, wa, sms, messages, pendingTopUps, optedOut] = await Promise.all([
    getTranslations("messages"),
    getFormatter(),
    whatsappAccount(),
    smsProvider(),
    db.message.findMany({
      where: { eventId: event.id, channel: { in: ["WHATSAPP", "SMS"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { household: { select: { name: true } } },
    }),
    db.payment.findMany({ where: { eventId: event.id, credits: { not: null }, status: "PENDING" }, orderBy: { createdAt: "desc" } }),
    db.household.count({ where: { eventId: event.id, deletedAt: null, optedOutAt: { not: null } } }),
  ]);
  const schedule = readSchedule(event.messagingSchedule);
  const kindLabel = (kind: string) =>
    kind === "wa:invite" ? t("kinds.invite") : kind.startsWith("wa:reminder:") ? t("kinds.reminder", { days: kind.match(/(\d+)d$/)?.[1] ?? "" }) : kind.startsWith("wa:daybefore:") ? t("kinds.dayBefore") : kind === "wa:reply" ? t("kinds.reply") : kind;

  return (
    <div className="grid w-full gap-8">
      <section className="grid gap-2" aria-labelledby="channels">
        <h2 id="channels" className="text-lg font-semibold">{t("channels")}</h2>
        <ul className="grid gap-1 text-base">
          <li>{wa ? t("whatsappOn") : t("whatsappOff")}</li>
          <li>{sms ? t("smsOn") : t("smsOff")}</li>
          {optedOut > 0 && <li className="text-muted-foreground">{t("optedOut", { count: optedOut })}</li>}
        </ul>
        {event.status !== "PUBLISHED" && <p className="text-base text-amber-700 dark:text-amber-400">{t("draft")}</p>}
      </section>

      <section className="grid gap-3" aria-labelledby="credits">
        <h2 id="credits" className="text-lg font-semibold">{t("credits")}</h2>
        <p className="text-3xl font-semibold tabular-nums">{format.number(event.messageCredits)}</p>
        <p className="text-base text-muted-foreground">{t("costs", { wa: CREDIT_COST.WHATSAPP, sms: CREDIT_COST.SMS })}</p>
        {event.messageCredits === 0 && <p role="note" className="text-base font-medium text-destructive">{t("empty")}</p>}
        {canEdit && <CreditPacks eventId={event.id} packs={CREDIT_PACKS.map((p) => ({ ...p, price: format.number(p.priceLkr) }))} />}
        {pendingTopUps.length > 0 && (
          <ul className="grid gap-1 text-base text-muted-foreground">
            {pendingTopUps.map((p) => (
              <li key={p.id}>{t("pendingTopUp", { credits: p.credits ?? 0, date: format.dateTime(p.createdAt, { dateStyle: "medium" }) })}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3" aria-labelledby="schedule">
        <h2 id="schedule" className="text-lg font-semibold">{t("schedule")}</h2>
        <p className="text-base text-muted-foreground">{t("scheduleHint")}</p>
        <ScheduleForm eventId={event.id} canEdit={canEdit} hasDeadline={!!event.rsvpDeadline} initial={schedule} />
      </section>

      <section className="grid gap-3" aria-labelledby="log">
        <h2 id="log" className="text-lg font-semibold">{t("log")}</h2>
        {messages.length === 0 ? (
          <p className="text-base text-muted-foreground">{t("noMessages")}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-base">
              <thead className="bg-muted/50 text-left">
                <tr>
                  {["household", "message", "channel", "status", "time"].map((c) => (
                    <th key={c} className="p-2 font-medium">{t(`columns.${c}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {messages.map((m) => (
                  <tr key={m.id} className="border-t align-top">
                    <td className="p-2">{m.household?.name ?? m.to}</td>
                    <td className="p-2">{kindLabel(m.kind)}</td>
                    <td className="p-2">{m.channel === "WHATSAPP" ? "WhatsApp" : "SMS"}</td>
                    <td className="p-2">
                      <span className={`rounded-full px-2 py-0.5 text-sm font-medium ${STATUS_STYLE[m.status]}`}>{t(`statuses.${m.status}`)}</span>
                      {m.error && <p className="mt-1 max-w-64 text-sm text-muted-foreground">{m.error}</p>}
                    </td>
                    <td className="p-2 whitespace-nowrap text-muted-foreground">{format.dateTime(m.createdAt, { dateStyle: "medium", timeStyle: "short", timeZone: event.timezone })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
