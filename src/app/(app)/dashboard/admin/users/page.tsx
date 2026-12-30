import { Users } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { listQuery } from "@/lib/admin";
import { longDate } from "@/lib/datetime";
import { pageTitle } from "@/lib/page-title";
import { adminUsers } from "@/server/admin-data";
import { ListBar, PageLinks, ROW, TABLE, TD, TH, THEAD } from "../parts";
import { DisableButton } from "../row-actions";

export const generateMetadata = pageTitle("admin", "nav.users");

const BASE = "/dashboard/admin/users";

/** Every host account, newest first. */
export default async function AdminUsersPage({ searchParams }: PageProps<"/dashboard/admin/users">) {
  const query = listQuery(await searchParams);
  const [{ total, rows }, t, plans, format, locale] = await Promise.all([adminUsers(query), getTranslations("admin"), getTranslations("plans.names"), getFormatter(), getLocale()]);
  return (
    <div className="grid w-full gap-4">
      <ListBar base={BASE} q={query.q} status={null} labels={{ search: t("search"), placeholder: t("searchUsers"), all: t("all"), filter: t("filter") }} />
      {rows.length === 0 ? (
        <EmptyState icon={Users} body={t("noResults")} />
      ) : (
        <div className="panel overflow-x-auto">
          <table className={TABLE}>
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{t("cols.user")}</th>
                <th className={TH}>{t("cols.joined")}</th>
                <th className={TH}>{t("cols.events")}</th>
                <th className={TH}>{t("cols.plan")}</th>
                <th className={TH}>{t("cols.source")}</th>
                <th className={TH} aria-label={t("cols.actions")} />
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className={ROW}>
                  <td className={TD}>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                      {u.name || u.email}
                      {u.disabledAt && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium whitespace-nowrap text-muted-foreground ring-1 ring-edge/70 ring-inset">{t("disabledChip")}</span>}
                    </span>
                    <span className="block text-sm break-all text-muted-foreground">
                      {u.name ? u.email : null}
                      {!u.emailVerified && <span>{u.name ? " · " : ""}{t("notVerified")}</span>}
                    </span>
                  </td>
                  <td className={`${TD} whitespace-nowrap`}>{longDate(u.createdAt, "Asia/Colombo", locale, false)}</td>
                  <td className={`${TD} tabular-nums`}>{format.number(u._count.memberships)}</td>
                  <td className={TD}>{u.intendedPlan ? plans(u.intendedPlan) : "—"}</td>
                  <td className={`${TD} break-all text-muted-foreground`}>{u.signupSource ?? t("direct")}</td>
                  <td className={`${TD} text-right`}>{!u.admin && <DisableButton userId={u.id} who={u.name || u.email} disabled={!!u.disabledAt} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <PageLinks base={BASE} q={query.q} status={null} page={query.page} total={total} labels={{ range: (from, to, all) => t("range", { from, to, total: all }), prev: t("prev"), next: t("next") }} />
    </div>
  );
}
