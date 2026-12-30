import { LayoutTemplate } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { pageTitle } from "@/lib/page-title";
import { cn } from "@/lib/utils";
import { adminTemplates } from "@/server/admin-data";
import { TemplateToggle } from "../control-forms";
import { ROW, TABLE, TD, TH, THEAD } from "../parts";

export const generateMetadata = pageTitle("admin", "nav.templates");

/** Every template in the catalogue: which are offered to hosts, and how many cards were made from each. */
export default async function AdminTemplatesPage() {
  const [rows, t, styles, languages, format] = await Promise.all([adminTemplates(), getTranslations("admin"), getTranslations("design.styles"), getTranslations("languages"), getFormatter()]);
  if (rows.length === 0) return <EmptyState icon={LayoutTemplate} body={t("noResults")} />;
  const shown = rows.filter((r) => r.isActive).length;
  return (
    <div className="grid w-full gap-4">
      <p className="max-w-2xl text-base text-muted-foreground">{t("catalogue.intro", { shown, total: rows.length })}</p>
      <div className="panel overflow-x-auto">
        <table className={TABLE}>
          <thead className={THEAD}>
            <tr>
              <th className={TH}>{t("cols.template")}</th>
              <th className={TH}>{t("cols.style")}</th>
              <th className={TH}>{t("cols.language")}</th>
              <th className={TH}>{t("cols.cards")}</th>
              <th className={TH}>{t("cols.status")}</th>
              <th className={TH} aria-label={t("cols.actions")} />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={ROW}>
                <td className={TD}>
                  <span className="block font-medium">{r.name}</span>
                  <span className="block text-sm break-all text-muted-foreground">{r.key}</span>
                </td>
                <td className={TD}>{styles.has(r.style as never) ? styles(r.style as never) : r.style}</td>
                <td className={TD}>{languages.has(r.language as never) ? languages(r.language as never) : r.language}</td>
                <td className={`${TD} tabular-nums`}>{format.number(r._count.designs)}</td>
                <td className={TD}>
                  <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", r.isActive ? "bg-success/10 text-success ring-success/25" : "bg-muted text-muted-foreground ring-edge/70")}>
                    {t(r.isActive ? "catalogue.live" : "catalogue.off")}
                  </span>
                </td>
                <td className={`${TD} text-right`}>
                  <TemplateToggle templateId={r.id} name={r.name} active={r.isActive} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
