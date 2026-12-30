import { Banknote } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { listQuery } from "@/lib/admin";
import { longDate } from "@/lib/datetime";
import { pageTitle } from "@/lib/page-title";
import { adminPayments } from "@/server/admin-data";
import { ListBar, PageLinks, PaymentBadge, ROW, TABLE, TD, TH, THEAD } from "../parts";

export const generateMetadata = pageTitle("admin", "nav.payments");

const BASE = "/dashboard/admin/payments";
const STATUSES = ["PAID", "PENDING", "FAILED", "REFUNDED"] as const;

/** Every payment: plan purchases and message-credit top-ups, newest first. */
export default async function AdminPaymentsPage({ searchParams }: PageProps<"/dashboard/admin/payments">) {
  const query = listQuery(await searchParams, STATUSES);
  const [{ total, rows }, t, plans, format, locale] = await Promise.all([adminPayments(query), getTranslations("admin"), getTranslations("plans.names"), getFormatter(), getLocale()]);
  return (
    <div className="grid w-full gap-4">
      <ListBar
        base={BASE}
        q={query.q}
        status={query.status}
        statuses={STATUSES.map((value) => ({ value, label: t(`paymentStatus.${value}`) }))}
        labels={{ search: t("search"), placeholder: t("searchPayments"), all: t("all"), filter: t("filter") }}
      />
      {rows.length === 0 ? (
        <EmptyState icon={Banknote} body={t("noResults")} />
      ) : (
        <div className="panel overflow-x-auto">
          <table className={TABLE}>
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{t("cols.date")}</th>
                <th className={TH}>{t("cols.user")}</th>
                <th className={TH}>{t("cols.item")}</th>
                <th className={TH}>{t("cols.amount")}</th>
                <th className={TH}>{t("cols.status")}</th>
                <th className={TH}>{t("cols.reference")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className={ROW}>
                  <td className={`${TD} whitespace-nowrap`}>{longDate(p.createdAt, "Asia/Colombo", locale, false)}</td>
                  <td className={`${TD} break-all`}>{p.user.email}</td>
                  <td className={TD}>
                    <span className="block font-medium">{p.plan ? t("planItem", { plan: plans(p.plan) }) : t("credits", { count: p.credits ?? 0 })}</span>
                    {p.coupon && <span className="block text-sm text-muted-foreground">{t("coupons.usedOn", { code: p.coupon.code, discount: format.number(Number(p.discount ?? 0), { style: "currency", currency: p.currency, maximumFractionDigits: 0 }) })}</span>}
                    <span className="block text-sm text-muted-foreground">{p.event?.title ?? "—"}</span>
                  </td>
                  <td className={`${TD} font-medium whitespace-nowrap tabular-nums`}>{format.number(Number(p.amount), { style: "currency", currency: p.currency })}</td>
                  <td className={TD}><PaymentBadge status={p.status} label={t(`paymentStatus.${p.status}`)} /></td>
                  <td className={`${TD} text-sm break-all text-muted-foreground`}>
                    {p.provider}
                    {p.providerRef ? ` · ${p.providerRef}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PageLinks base={BASE} q={query.q} status={query.status} page={query.page} total={total} labels={{ range: (from, to, all) => t("range", { from, to, total: all }), prev: t("prev"), next: t("next") }} />
    </div>
  );
}
