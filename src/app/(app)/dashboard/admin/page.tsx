import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { prototypeMode } from "@/lib/flags";
import { requirePlatformAdmin } from "@/server/admin";
import { channelSummary } from "@/server/channels";
import { db } from "@/server/db";
import { SmsForm, TopUpButtons, WhatsAppForm } from "./forms";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** Platform settings: the shared WhatsApp number, SMS fallback, and credit top-up approvals. */
export default async function AdminPage() {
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

  return (
    <div className="grid max-w-3xl gap-10">
      <h1 className="text-4xl font-semibold">{t("title")}</h1>

      <section className="grid gap-3" aria-labelledby="wa">
        <h2 id="wa" className="text-lg font-semibold">{t("whatsapp")}</h2>
        <p className="text-sm text-muted-foreground">{t("whatsappHint")}</p>
        <dl className="grid gap-1 rounded-lg border bg-muted/40 p-3 text-sm">
          <div><dt className="inline font-medium">{t("webhookUrl")}: </dt><dd className="inline break-all">{APP_URL}/api/whatsapp/webhook</dd></div>
          <div><dt className="inline font-medium">{t("buttonUrl")}: </dt><dd className="inline break-all">{APP_URL}/i/{"{{1}}"}</dd></div>
          <div><dt className="inline font-medium">{t("verifyToken")}: </dt><dd className="inline">{verifyToken ? t("verifyTokenStored") : t("verifyTokenAfterSave")}</dd></div>
        </dl>
        <WhatsAppForm config={wa?.config ?? null} storedSecrets={wa?.storedSecrets ?? []} />
      </section>

      <section className="grid gap-3" aria-labelledby="sms">
        <h2 id="sms" className="text-lg font-semibold">{t("sms")}</h2>
        <p className="text-sm text-muted-foreground">{t("smsHint")}</p>
        <SmsForm config={sms?.config ?? null} storedSecrets={sms?.storedSecrets ?? []} />
      </section>

      <section className="grid gap-3" aria-labelledby="topups">
        <h2 id="topups" className="text-lg font-semibold">{t("topUps", { count: topUps.length })}</h2>
        {topUps.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noTopUps")}</p>
        ) : (
          <ul className="grid gap-2">
            {topUps.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm">
                <span>
                  <span className="font-medium">{p.event?.title ?? "—"}</span> · {t("credits", { count: p.credits ?? 0 })} · LKR {format.number(Number(p.amount))}
                  <br />
                  <span className="text-muted-foreground">
                    {p.user.email} · {format.dateTime(p.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </span>
                <TopUpButtons id={p.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
