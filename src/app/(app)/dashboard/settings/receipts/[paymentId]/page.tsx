import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { BrandName, LogoMark } from "@/components/logo";
import { readBilling } from "@/lib/plans";
import { requireUserId } from "@/server/access";
import { db } from "@/server/db";
import { PrintButton } from "./print-button";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("receipt", "title");

// A receipt for one of the signed-in user's own paid payments. Printable: the browser's print dialog saves a PDF.
export default async function ReceiptPage({ params }: PageProps<"/dashboard/settings/receipts/[paymentId]">) {
  const userId = await requireUserId();
  const { paymentId } = await params;
  const [t, format, payment] = await Promise.all([
    getTranslations(),
    getFormatter(),
    // Scoped to the user: someone else's payment id is a 404.
    db.payment.findFirst({
      where: { id: paymentId, userId, status: "PAID" },
      include: { event: { select: { title: true } }, user: { select: { name: true, email: true } } },
    }),
  ]);
  if (!payment) notFound();
  const billing = readBilling(payment.billing);
  const event = payment.event?.title ?? t("account.itemDeletedEvent");
  const item = payment.plan
    ? t("account.itemPlan", { plan: t(`plans.names.${payment.plan}`), event })
    : t("account.itemCredits", { count: payment.credits ?? 0, event });
  const method = payment.provider === "paymentslk" || payment.provider === "manual" ? t(`receipt.methods.${payment.provider}`) : payment.provider;
  const row = "flex flex-wrap justify-between gap-x-6 gap-y-1 border-b py-3";

  return (
    <div className="grid w-full max-w-2xl gap-5">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href="/dashboard/settings" className="flex items-center gap-1 text-base text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> {t("receipt.back")}
        </Link>
        <PrintButton label={t("receipt.print")} />
      </div>
      <article className="grid gap-6 rounded-2xl border bg-card p-6 shadow-xs sm:p-8 print:border-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <p className="flex items-center gap-2.5 font-heading text-2xl font-semibold">
            <LogoMark />
            <span>
              <BrandName name={t("app.name")} />
            </span>
          </p>
          <h1 className="font-heading text-3xl font-semibold">{t("receipt.title")}</h1>
        </header>
        <dl className="text-base">
          <div className={row}>
            <dt className="text-muted-foreground">{t("receipt.number")}</dt>
            <dd className="font-medium break-all">{payment.id}</dd>
          </div>
          <div className={row}>
            <dt className="text-muted-foreground">{t("receipt.paidOn")}</dt>
            <dd className="font-medium">{format.dateTime(payment.paidAt ?? payment.createdAt, { dateStyle: "long", timeStyle: "short" })}</dd>
          </div>
          <div className={row}>
            <dt className="text-muted-foreground">{t("receipt.billedTo")}</dt>
            <dd className="text-right font-medium">
              {billing?.name ?? payment.user.name ?? payment.user.email}
              <span className="block font-normal text-muted-foreground">{payment.user.email}</span>
              {billing && [billing.address, billing.city, billing.country].some(Boolean) && (
                <span className="block font-normal text-muted-foreground">
                  {[billing.address, billing.city, billing.country].filter(Boolean).join(", ")}
                </span>
              )}
            </dd>
          </div>
          <div className={row}>
            <dt className="text-muted-foreground">{t("receipt.item")}</dt>
            <dd className="font-medium">{item}</dd>
          </div>
          <div className={row}>
            <dt className="text-muted-foreground">{t("receipt.method")}</dt>
            <dd className="font-medium">{method}</dd>
          </div>
          {payment.providerRef && (
            <div className={row}>
              <dt className="text-muted-foreground">{t("receipt.reference")}</dt>
              <dd className="font-medium break-all">{payment.providerRef}</dd>
            </div>
          )}
          <div className="flex justify-between gap-6 pt-4 text-base">
            <dt className="font-semibold">{t("receipt.amount")}</dt>
            <dd className="font-heading text-2xl font-semibold lining-nums">{format.number(Number(payment.amount), { style: "currency", currency: payment.currency })}</dd>
          </div>
        </dl>
      </article>
    </div>
  );
}
