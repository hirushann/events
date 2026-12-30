import { CircleCheck } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { listQuery } from "@/lib/admin";
import { clockTime, longDate } from "@/lib/datetime";
import { ERROR_SOURCES } from "@/lib/error-log";
import { pageTitle } from "@/lib/page-title";
import { adminErrors } from "@/server/admin-data";
import { ListBar, PageLinks, ROW, TABLE, TD, TH, THEAD } from "../parts";
import { ClearLogButton, RemoveErrorButton } from "../row-actions";

export const generateMetadata = pageTitle("admin", "nav.logs");

const BASE = "/dashboard/admin/logs";
const ZONE = "Asia/Colombo";

/** What went wrong on the server: each distinct error once, with how often and when it was last seen. */
export default async function AdminLogsPage({ searchParams }: PageProps<"/dashboard/admin/logs">) {
  const query = listQuery(await searchParams, ERROR_SOURCES);
  const [{ total, rows }, t, format, locale] = await Promise.all([adminErrors(query), getTranslations("admin"), getFormatter(), getLocale()]);
  const when = (date: Date) => `${longDate(date, ZONE, locale, false)}, ${clockTime(date, ZONE, locale)}`;
  const filtered = Boolean(query.q || query.status);

  return (
    <div className="grid w-full gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">{t("logs.intro")}</p>
        {total > 0 && !filtered && <ClearLogButton />}
      </div>
      <ListBar
        base={BASE}
        q={query.q}
        status={query.status}
        statuses={ERROR_SOURCES.map((value) => ({ value, label: t(`logs.sources.${value}`) }))}
        labels={{ search: t("search"), placeholder: t("logs.search"), all: t("all"), filter: t("filter") }}
      />
      {rows.length === 0 ? (
        <EmptyState icon={CircleCheck} body={filtered ? t("noResults") : t("logs.empty")} />
      ) : (
        <div className="panel overflow-x-auto">
          <table className={TABLE}>
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{t("logs.lastSeen")}</th>
                <th className={TH}>{t("logs.error")}</th>
                <th className={TH}>{t("logs.source")}</th>
                <th className={TH}>{t("logs.times")}</th>
                <th className={TH} aria-label={t("logs.remove")} />
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} className={ROW}>
                  <td className={`${TD} whitespace-nowrap`}>{when(e.lastSeenAt)}</td>
                  <td className={`${TD} max-w-xl`}>
                    <span className="block font-medium break-words">{e.message}</span>
                    {(e.path || e.place) && (
                      <span className="block text-sm break-all text-muted-foreground">{[e.method && e.path ? `${e.method} ${e.path}` : e.path, e.place !== e.path && e.place].filter(Boolean).join(" · ")}</span>
                    )}
                    <details className="mt-1 text-sm">
                      <summary className="tap w-fit cursor-pointer text-muted-foreground hover:text-foreground">{t("logs.details")}</summary>
                      <p className="mt-2 text-muted-foreground">
                        {t("logs.firstSeen", { date: when(e.firstSeenAt) })}
                        {e.digest ? ` · ${e.digest}` : ""}
                      </p>
                      {e.stack && <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap">{e.stack}</pre>}
                    </details>
                  </td>
                  <td className={TD}>
                    <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-xs font-medium whitespace-nowrap text-muted-foreground ring-1 ring-edge/70 ring-inset">{t(`logs.sources.${e.source}`)}</span>
                  </td>
                  <td className={`${TD} tabular-nums`}>{format.number(e.count)}</td>
                  <td className={`${TD} text-right`}><RemoveErrorButton errorId={e.id} /></td>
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
