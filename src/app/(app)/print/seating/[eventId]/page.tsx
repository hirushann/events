import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { requireEventAccess } from "@/server/access";
import { loadSeatingChart } from "@/server/seating";
import { PrintButton } from "./print-button";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("seating", "title");

/** Printable seating chart for one function: every table with its guests, then all guests A–Z with their table. */
export default async function SeatingPrintPage({ params, searchParams }: PageProps<"/print/seating/[eventId]">) {
  const { eventId } = await params;
  const { f } = await searchParams;
  const { event } = await requireEventAccess(eventId);
  const chart = typeof f === "string" ? await loadSeatingChart(event.id, f) : null;
  if (!chart) notFound();
  const [t, format] = await Promise.all([getTranslations("seating"), getFormatter()]);
  const byName = chart.tables
    .flatMap((tb) => tb.guests.map((g) => ({ ...g, table: tb.name })))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="mx-auto grid w-full max-w-5xl gap-8 bg-white p-6 text-black print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={`/dashboard/events/${event.id}/seating?f=${chart.function.id}`} className={buttonVariants({ variant: "ghost", size: "lg" })}>
          <ArrowLeft aria-hidden /> {t("print.back")}
        </Link>
        <PrintButton label={t("print.print")} />
        <p className="text-base text-neutral-600">{t("print.hint")}</p>
      </div>

      <header className="grid gap-1 border-b border-neutral-300 pb-3">
        <h1 className="font-heading text-3xl font-semibold">{event.title}</h1>
        <p className="text-neutral-700">
          {t("titleFor", { name: chart.function.name })} · {format.dateTime(chart.function.startsAt, { dateStyle: "long", timeZone: event.timezone })}
        </p>
      </header>

      {chart.tables.length === 0 ? (
        <p className="text-neutral-600">{t("noTables")}</p>
      ) : (
        <section aria-labelledby="print-tables" className="grid gap-3">
          <h2 id="print-tables" className="text-lg font-semibold">{t("print.byTable")}</h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 print:grid-cols-3">
            {chart.tables.map((tb) => (
              <li key={tb.id} className="break-inside-avoid rounded-lg border border-neutral-400 p-3">
                <p className="flex items-baseline justify-between gap-2 border-b border-neutral-300 pb-1 font-semibold">
                  {tb.name}
                  <span className="text-sm font-normal text-neutral-600 tabular-nums">{t("occupancy", { used: tb.guests.length, capacity: tb.capacity })}</span>
                </p>
                {tb.guests.length === 0 ? (
                  <p className="pt-2 text-base text-neutral-500">{t("emptyTable")}</p>
                ) : (
                  <ol className="list-decimal pt-2 pl-5 text-base leading-relaxed">
                    {tb.guests.map((g, i) => (
                      <li key={i}>
                        {g.name}
                        {g.household !== g.name && <span className="text-neutral-500"> · {g.household}</span>}
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {byName.length > 0 && (
        <section aria-labelledby="print-names" className="grid gap-3 print:break-before-page">
          <h2 id="print-names" className="text-lg font-semibold">{t("print.byName")}</h2>
          <ul className="columns-2 gap-8 text-base md:columns-3 print:columns-3">
            {byName.map((g, i) => (
              <li key={i} className="flex break-inside-avoid justify-between gap-3 border-b border-dotted border-neutral-300 py-1">
                <span>{g.name}</span>
                <span className="font-medium">{g.table}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
