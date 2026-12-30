import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { prototypeMode } from "@/lib/flags";
import { requirePlatformAdmin } from "@/server/admin";
import { channelSummary } from "@/server/channels";
import { db } from "@/server/db";
import { SmsForm, TopUpButtons, WhatsAppForm } from "../forms";
import { appUrl } from "@/lib/app-url";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("admin", "title");


/** Platform settings: the shared WhatsApp number, SMS fallback, and credit top-up approvals. Off in prototype mode. */
export default async function AdminSettingsPage() {
  await requirePlatformAdmin();
  if (prototypeMode()) notFound(); // everything here (WhatsApp, SMS, credit top-ups) is off in prototype mode
  const [t, format, wa, sms, topUps] = await Promise.all([
    getTranslations("admin"),
    getFormatter(),
    channelSummary("whatsapp"),
    channelSummary("sms"),
    db.payment.findMany({
      where: { credits: { not: null }, status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { email: true } }, event: { select: { title: true, slug: true } } },
    }),
  ]);
  const verifyToken = wa?.storedSecrets.includes("verifyToken");

  const section = "panel panel-split";
  const intro = (id: string, title: string, hint?: string) => (
    <div className="grid content-start gap-1">
      <h2 id={id} className="text-lg">{title}</h2>
      {hint && <p className="text-base text-muted-foreground">{hint}</p>}
    </div>
  );

  return (
    <div className="grid w-full gap-6">

      <section className={section} aria-labelledby="wa">
        {intro("wa", t("whatsapp"), t("whatsappHint"))}
        <div className="grid max-w-2xl gap-6">
          <dl className="notice grid gap-1.5 text-sm">
            <div><dt className="inline font-semibold">{t("webhookUrl")}: </dt><dd className="inline break-all">{appUrl()}/api/whatsapp/webhook</dd></div>
            <div><dt className="inline font-semibold">{t("buttonUrl")}: </dt><dd className="inline break-all">{appUrl()}/i/{"{{1}}"}</dd></div>
            <div><dt className="inline font-semibold">{t("verifyToken")}: </dt><dd className="inline">{verifyToken ? t("verifyTokenStored") : t("verifyTokenAfterSave")}</dd></div>
          </dl>
          <WhatsAppForm config={wa?.config ?? null} storedSecrets={wa?.storedSecrets ?? []} />
        </div>
      </section>

      <section className={section} aria-labelledby="sms">
        {intro("sms", t("sms"), t("smsHint"))}
        <div className="max-w-2xl">
          <SmsForm config={sms?.config ?? null} storedSecrets={sms?.storedSecrets ?? []} />
        </div>
      </section>

      <section className={section} aria-labelledby="topups">
        {intro("topups", t("topUps", { count: topUps.length }))}
        {topUps.length === 0 ? (
          <p className="text-base text-muted-foreground">{t("noTopUps")}</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {topUps.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 text-base">
                <div className="grid min-w-0">
                  <span className="font-medium">
                    {p.event?.title ?? "—"} · {t("credits", { count: p.credits ?? 0 })} · <span className="tabular-nums">{format.number(Number(p.amount), { style: "currency", currency: p.currency })}</span>
                  </span>
                  <span className="text-sm break-all text-muted-foreground">
                    {p.user.email} · {format.dateTime(p.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </div>
                <TopUpButtons id={p.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
