import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { prototypeMode } from "@/lib/flags";
import { requirePlatformAdmin } from "@/server/admin";
import { channelSummary } from "@/server/channels";
import { db } from "@/server/db";
import { SmsForm, TopUpButtons, WhatsAppForm } from "./forms";
import { appUrl } from "@/lib/app-url";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("admin", "title");


/** Platform settings: the shared WhatsApp number, SMS fallback, and credit top-up approvals. */
export default async function AdminPage() {
  await requirePlatformAdmin();
  if (prototypeMode()) notFound(); // everything here (WhatsApp, SMS, credit top-ups) is off in prototype mode
  const [t, format, wa, sms, sources, topUps] = await Promise.all([
    getTranslations("admin"),
    getFormatter(),
    channelSummary("whatsapp"),
    channelSummary("sms"),
    db.user.groupBy({ by: ["signupSource"], where: { signupSource: { not: null } }, _count: true, orderBy: { _count: { signupSource: "desc" } }, take: 50 }),
    db.payment.findMany({
      where: { credits: { not: null }, status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { email: true } }, event: { select: { title: true, slug: true } } },
    }),
  ]);
  const verifyToken = wa?.storedSecrets.includes("verifyToken");

  return (
    <div className="grid w-full gap-10">
      <h1 className="text-4xl font-semibold">{t("title")}</h1>

      <section className="grid gap-3" aria-labelledby="wa">
        <h2 id="wa" className="text-lg font-semibold">{t("whatsapp")}</h2>
        <p className="text-base text-muted-foreground">{t("whatsappHint")}</p>
        <dl className="grid gap-1 rounded-lg border bg-muted/40 p-3 text-base">
          <div><dt className="inline font-medium">{t("webhookUrl")}: </dt><dd className="inline break-all">{appUrl()}/api/whatsapp/webhook</dd></div>
          <div><dt className="inline font-medium">{t("buttonUrl")}: </dt><dd className="inline break-all">{appUrl()}/i/{"{{1}}"}</dd></div>
          <div><dt className="inline font-medium">{t("verifyToken")}: </dt><dd className="inline">{verifyToken ? t("verifyTokenStored") : t("verifyTokenAfterSave")}</dd></div>
        </dl>
        <WhatsAppForm config={wa?.config ?? null} storedSecrets={wa?.storedSecrets ?? []} />
      </section>

      <section className="grid gap-3" aria-labelledby="sms">
        <h2 id="sms" className="text-lg font-semibold">{t("sms")}</h2>
        <p className="text-base text-muted-foreground">{t("smsHint")}</p>
        <SmsForm config={sms?.config ?? null} storedSecrets={sms?.storedSecrets ?? []} />
      </section>

      <section className="grid gap-3" aria-labelledby="sources">
        <h2 id="sources" className="text-lg font-semibold">{t("signups", { count: sources.reduce((n, s) => n + s._count, 0) })}</h2>
        <p className="text-base text-muted-foreground">{t("signupsHint")}</p>
        {sources.length > 0 && (
          <ul className="grid gap-1 text-base">
            {sources.map((s) => (
              <li key={s.signupSource} className="flex justify-between gap-3 rounded-lg border px-3 py-2">
                <span className="break-all">{s.signupSource}</span>
                <span className="font-medium tabular-nums">{s._count}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3" aria-labelledby="topups">
        <h2 id="topups" className="text-lg font-semibold">{t("topUps", { count: topUps.length })}</h2>
        {topUps.length === 0 ? (
          <p className="text-base text-muted-foreground">{t("noTopUps")}</p>
        ) : (
          <ul className="grid gap-2">
            {topUps.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-base">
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
