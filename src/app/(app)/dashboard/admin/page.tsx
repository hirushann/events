import { Banknote, CalendarHeart, Home, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { StatTile } from "@/components/stat-tile";
import { longDate } from "@/lib/datetime";
import { PLANS } from "@/lib/plans";
import { pageTitle } from "@/lib/page-title";
import { adminRecentErrors, adminTotals } from "@/server/admin-data";
import { PaymentBadge } from "./parts";

export const generateMetadata = pageTitle("admin", "heading");

const ZONE = "Asia/Colombo";

/** The whole platform at a glance: accounts, events, households, money in, and the latest of each. */
export default async function AdminPage() {
  const [d, t, plans, format, locale, errors] = await Promise.all([adminTotals(), getTranslations("admin"), getTranslations("plans.names"), getFormatter(), getLocale(), adminRecentErrors()]);
  const money = (amount: number, currency = "LKR") => format.number(amount, { style: "currency", currency, maximumFractionDigits: 0 });

  const panel = (id: string, title: string, children: ReactNode, more?: string) => (
    <section aria-labelledby={id} className="panel panel-pad grid content-start gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-lg">{title}</h2>
        {more && (
          <Link href={more} className="tap text-sm font-medium text-primary underline-offset-4 hover:underline">
            {t("viewAll")}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
  const peak = Math.max(1, ...d.month.daily.map((x) => x.count));
  const none = <p className="text-base text-muted-foreground">{t("none")}</p>;
  const rows = "divide-y text-base";
  const row = "flex items-center justify-between gap-3 py-2.5";

  return (
    <div className="grid w-full gap-6">
      {errors > 0 && (
        <p className="notice notice-error flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          {t("logs.recent", { count: errors })}
          <Link href="/dashboard/admin/logs" className="tap font-medium underline underline-offset-4">
            {t("logs.view")}
          </Link>
        </p>
      )}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Users} label={t("stats.users")} value={format.number(d.users)} note={t("stats.usersNote", { count: d.newUsers })} />
        <StatTile icon={CalendarHeart} label={t("stats.events")} value={format.number(d.events)} note={t("stats.eventsNote", { published: d.published, draft: d.draft })} />
        <StatTile icon={Home} label={t("stats.households")} value={format.number(d.households)} note={t("stats.householdsNote")} />
        <StatTile icon={Banknote} label={t("stats.revenue")} value={money(d.revenue)} note={t("stats.revenueNote", { paid: d.paid, pending: d.pending })} />
      </dl>

      <section aria-labelledby="month" className="panel panel-pad grid gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="month" className="text-lg">{t("month.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("month.summary", { users: d.month.users, events: d.month.events, revenue: money(d.month.revenue) })}</p>
        </div>
        {/* Sign-ups a day. One bar per day; the busiest day sets the scale. */}
        <div role="img" aria-label={t("month.chart", { users: d.month.users })} className="flex h-28 items-end gap-1">
          {d.month.daily.map(({ day, count }) => (
            <div key={day} title={`${longDate(new Date(`${day}T06:00:00Z`), ZONE, locale, false)}: ${count}`} className="flex h-full flex-1 items-end rounded-sm bg-muted">
              <div className="w-full rounded-sm bg-primary" style={{ height: `${(count / peak) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="flex justify-between gap-3 text-xs text-muted-foreground">
          <span>{longDate(new Date(`${d.month.daily[0].day}T06:00:00Z`), ZONE, locale, false)}</span>
          <span>{t("month.axis", { peak })}</span>
          <span>{t("month.today")}</span>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {panel(
          "latest-users",
          t("latestUsers"),
          d.latestUsers.length === 0 ? none : (
            <ul className={rows}>
              {d.latestUsers.map((u) => (
                <li key={u.id} className={row}>
                  <span className="grid min-w-0">
                    <span className="truncate font-medium">{u.name || u.email}</span>
                    {u.name && <span className="truncate text-sm text-muted-foreground">{u.email}</span>}
                  </span>
                  <span className="shrink-0 text-sm text-muted-foreground">{longDate(u.createdAt, ZONE, locale, false)}</span>
                </li>
              ))}
            </ul>
          ),
          "/dashboard/admin/users",
        )}
        {panel(
          "latest-payments",
          t("latestPayments"),
          d.latestPayments.length === 0 ? none : (
            <ul className={rows}>
              {d.latestPayments.map((p) => (
                <li key={p.id} className={row}>
                  <span className="grid min-w-0">
                    <span className="font-medium tabular-nums">
                      {money(Number(p.amount), p.currency)} · {p.plan ? t("planItem", { plan: plans(p.plan) }) : t("credits", { count: p.credits ?? 0 })}
                    </span>
                    <span className="truncate text-sm text-muted-foreground">{p.user.email}</span>
                  </span>
                  <PaymentBadge status={p.status} label={t(`paymentStatus.${p.status}`)} />
                </li>
              ))}
            </ul>
          ),
          "/dashboard/admin/payments",
        )}
        {panel(
          "by-plan",
          t("byPlan"),
          <ul className={rows}>
            {PLANS.map((plan) => (
              <li key={plan} className={row}>
                <span>{plans(plan)}</span>
                <span className="font-semibold tabular-nums">{format.number(d.byPlan.find((p) => p.plan === plan)?.count ?? 0)}</span>
              </li>
            ))}
          </ul>,
          "/dashboard/admin/events",
        )}
        {panel(
          "sources",
          t("signups", { count: d.sources.reduce((n, s) => n + s.count, 0) }),
          <>
            <p className="text-base text-muted-foreground">{t("signupsHint")}</p>
            {d.sources.length > 0 && (
              <ul className={rows}>
                {d.sources.map((s) => (
                  <li key={s.source} className={row}>
                    <span className="break-all">{s.source}</span>
                    <span className="font-semibold tabular-nums">{format.number(s.count)}</span>
                  </li>
                ))}
              </ul>
            )}
          </>,
        )}
        {d.messages.length > 0 &&
          panel(
            "messages",
            t("messages"),
            <ul className={rows}>
              {d.messages.map((m) => (
                <li key={m.channel} className={row}>
                  <span>{t(`channel.${m.channel}`)}</span>
                  <span className="font-semibold tabular-nums">{format.number(m.count)}</span>
                </li>
              ))}
            </ul>,
          )}
      </div>
      <p className="text-sm text-muted-foreground">{t("privacy")}</p>
    </div>
  );
}
