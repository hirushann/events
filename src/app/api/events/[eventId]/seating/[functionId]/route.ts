import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireEventAccess } from "@/server/access";
import { loadSeatingChart } from "@/server/seating";
import { writeXlsx } from "@/server/spreadsheet";

// GET /api/events/:eventId/seating/:functionId — guest list per table (Excel): table, seat, guest, household, reply.
export async function GET(_req: Request, { params }: RouteContext<"/api/events/[eventId]/seating/[functionId]">) {
  const { eventId, functionId } = await params;
  const { event } = await requireEventAccess(eventId);
  const chart = await loadSeatingChart(event.id, functionId);
  if (!chart) notFound();
  const [t, tGuests] = await Promise.all([getTranslations("seating"), getTranslations("guests")]);
  const status = (s: string) => tGuests(`statuses.${s === "ATTENDING" ? "attending" : s === "DECLINED" ? "declined" : "pending"}`);

  const rows = chart.tables.flatMap((tb) =>
    tb.guests.length
      ? tb.guests.map((g, i) => [tb.name, i + 1, g.name, g.household, status(g.status)])
      : [[tb.name, "", t("emptyTable"), "", ""]],
  );
  const body = await writeXlsx(chart.function.name.slice(0, 31), [t("export.table"), t("export.seat"), t("export.guest"), t("export.household"), t("export.reply")], rows);
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${event.slug}-seating.xlsx"`,
      "cache-control": "private, no-store",
    },
  });
}
