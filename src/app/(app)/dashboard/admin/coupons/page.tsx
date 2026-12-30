import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { couponProblem, todayInSriLanka } from "@/lib/coupons";
import { longDate } from "@/lib/datetime";
import { pageTitle } from "@/lib/page-title";
import { cn } from "@/lib/utils";
import { adminCoupons } from "@/server/admin-data";
import { CouponForm, CouponToggle } from "../control-forms";
import { ROW, TABLE, TD, TH, THEAD } from "../parts";

export const generateMetadata = pageTitle("admin", "nav.coupons");

const ZONE = "Asia/Colombo";
const STATE = { couponUnknown: "stopped", couponExpired: "expired", couponUsedUp: "usedUp" } as const;

/** Discount codes: make one, see how much each has been used, switch one off. */
export default async function AdminCouponsPage() {
  const [rows, t, format, locale] = await Promise.all([adminCoupons(), getTranslations("admin"), getFormatter(), getLocale()]);
  const money = (amount: number) => format.number(amount, { style: "currency", currency: "LKR", maximumFractionDigits: 0 });
  return (
    <div className="grid w-full gap-4">
      <CouponForm today={todayInSriLanka()} />
      <p className="text-sm text-muted-foreground">{t("coupons.intro")}</p>
      {rows.length === 0 ? (
        <p className="notice">{t("coupons.none")}</p>
      ) : (
        <div className="panel overflow-x-auto">
          <table className={TABLE}>
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{t("cols.coupon")}</th>
                <th className={TH}>{t("cols.discount")}</th>
                <th className={TH}>{t("cols.used")}</th>
                <th className={TH}>{t("cols.given")}</th>
                <th className={TH}>{t("cols.lastDay")}</th>
                <th className={TH}>{t("cols.status")}</th>
                <th className={TH} aria-label={t("cols.actions")} />
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const problem = couponProblem(c, c.used) as keyof typeof STATE | null;
                return (
                  <tr key={c.id} className={ROW}>
                    <td className={`${TD} font-medium break-all`}>{c.code}</td>
                    <td className={`${TD} whitespace-nowrap`}>{c.kind === "PERCENT" ? t("coupons.off", { value: c.value }) : t("coupons.offFixed", { value: money(c.value) })}</td>
                    <td className={`${TD} whitespace-nowrap tabular-nums`}>{c.maxUses === null ? t("coupons.usesOpen", { used: c.used }) : t("coupons.uses", { used: c.used, max: c.maxUses })}</td>
                    <td className={`${TD} whitespace-nowrap tabular-nums`}>{money(c.given)}</td>
                    <td className={`${TD} whitespace-nowrap`}>{c.expiresAt ? longDate(c.expiresAt, ZONE, locale, false) : t("coupons.noEnd")}</td>
                    <td className={TD}>
                      <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", problem ? "bg-muted text-muted-foreground ring-edge/70" : "bg-success/10 text-success ring-success/25")}>
                        {t(`coupons.${problem ? STATE[problem] : "live"}`)}
                      </span>
                    </td>
                    <td className={`${TD} text-right`}>
                      <CouponToggle couponId={c.id} code={c.code} active={c.isActive} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
