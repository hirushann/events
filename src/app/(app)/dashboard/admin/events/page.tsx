import { CalendarHeart, ExternalLink } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { StatusBadge } from "@/components/status-badge";
import { listQuery } from "@/lib/admin";
import { longDate } from "@/lib/datetime";
import { pageTitle } from "@/lib/page-title";
import { adminEvents } from "@/server/admin-data";
import { PLANS } from "@/lib/plans";
import { ListBar, PageLinks, ROW, TABLE, TD, TH, THEAD } from "../parts";
import { PlanSelect } from "../row-actions";

export const generateMetadata = pageTitle("admin", "nav.events");

const BASE = "/dashboard/admin/events";
const STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;

/** Every event on the platform, newest first, with its owner, plan and size. */
export default async function AdminEventsPage({ searchParams }: PageProps<"/dashboard/admin/events">) {
  const query = listQuery(await searchParams, STATUSES);
  const [{ total, rows }, t, events, plans, format, locale] = await Promise.all([
    adminEvents(query),
    getTranslations("admin"),
    getTranslations("events"),
    getTranslations("plans.names"),
    getFormatter(),
    getLocale(),
  ]);
  const names = Object.fromEntries(PLANS.map((p) => [p, plans(p)])) as Record<(typeof PLANS)[number], string>;
  return (
    <div className="grid w-full gap-4">
      <ListBar
        base={BASE}
        q={query.q}
        status={query.status}
        statuses={STATUSES.map((value) => ({ value, label: events(`status.${value}`) }))}
        labels={{ search: t("search"), placeholder: t("searchEvents"), all: t("all"), filter: t("filter") }}
      />
      {rows.length === 0 ? (
        <EmptyState icon={CalendarHeart} body={t("noResults")} />
      ) : (
        <div className="panel overflow-x-auto">
          <table className={TABLE}>
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{t("cols.event")}</th>
                <th className={TH}>{t("cols.status")}</th>
                <th className={TH}>{t("cols.plan")}</th>
                <th className={TH}>{t("cols.owner")}</th>
                <th className={TH}>{t("cols.households")}</th>
                <th className={TH}>{t("cols.created")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} className={ROW}>
                  <td className={TD}>
                    <span className="block font-medium">{e.title}</span>
                    <span className="block text-sm text-muted-foreground">
                      {events(`types.${e.type}`)} ·{" "}
                      {e.status === "PUBLISHED" ? (
                        <a href={`/e/${e.slug}`} target="_blank" rel="noopener" className="tap inline-flex items-center gap-1 break-all text-primary underline-offset-4 hover:underline">
                          /e/{e.slug} <ExternalLink aria-hidden className="size-3.5 shrink-0" />
                        </a>
                      ) : (
                        <span className="break-all">/e/{e.slug}</span>
                      )}
                    </span>
                  </td>
                  <td className={TD}><StatusBadge status={e.status} label={events(`status.${e.status}`)} /></td>
                  <td className={TD}><PlanSelect eventId={e.id} title={e.title} plan={e.plan} names={names} /></td>
                  <td className={`${TD} break-all text-muted-foreground`}>{e.members[0]?.user.email ?? "—"}</td>
                  <td className={`${TD} tabular-nums`}>{format.number(e._count.households)}</td>
                  <td className={`${TD} whitespace-nowrap`}>{longDate(e.createdAt, "Asia/Colombo", locale, false)}</td>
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
