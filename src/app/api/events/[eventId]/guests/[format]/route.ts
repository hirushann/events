import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { fontsCssUrl } from "@/lib/design/schema";
import { answerCell, householdStatus, listTotals } from "@/lib/guests";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { htmlToPdf } from "@/server/render";
import { writeXlsx } from "@/server/spreadsheet";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// GET /api/events/:eventId/guests/xlsx|pdf — guest list: household, members, functions, status, meal choice.
export async function GET(_req: Request, { params }: RouteContext<"/api/events/[eventId]/guests/[format]">) {
  const { eventId, format } = await params;
  if (format !== "xlsx" && format !== "pdf") notFound();
  const { event } = await requireEventAccess(eventId);
  const t = await getTranslations("guests");

  const [functions, questions, households] = await Promise.all([
    db.function.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.question.findMany({ where: { eventId: event.id }, orderBy: { sortOrder: "asc" }, select: { id: true, label: true, functionId: true } }),
    db.household.findMany({
      where: { eventId: event.id, deletedAt: null },
      orderBy: { name: "asc" },
      include: {
        invitations: { select: { functionId: true } },
        guests: {
          where: { deletedAt: null },
          orderBy: { sortOrder: "asc" },
          select: { name: true, dietary: true, answers: true, rsvps: { select: { functionId: true, status: true, answers: true } } },
        },
      },
    }),
  ]);
  const fnName = new Map(functions.map((f) => [f.id, f.name]));

  // RSVP question answers get a column each; the old free-text meal field only when someone has filled it.
  const withDietary = households.some((h) => h.guests.some((g) => g.dietary));
  const yesNo: [string, string] = [t("yes"), t("no")];
  const header = [
    t("columns.household"),
    t("columns.members"),
    t("columns.functions"),
    t("columns.status"),
    ...(withDietary ? [t("columns.meal")] : []),
    ...questions.map((q) => (q.functionId ? `${q.label} (${fnName.get(q.functionId)})` : q.label)),
  ];
  const rows = households.map((h) => {
    const ids = h.invitations.map((i) => i.functionId);
    const { status, attending } = householdStatus(h.guests, ids);
    return [
      h.name,
      h.guests.map((g) => g.name).join("\n"),
      functions.filter((f) => ids.includes(f.id)).map((f) => fnName.get(f.id)!).join("\n"),
      t(`statuses.${status}`) + (status === "attending" ? ` (${attending})` : ""),
      ...(withDietary ? [h.guests.filter((g) => g.dietary).map((g) => `${g.name}: ${g.dietary}`).join("\n")] : []),
      ...questions.map((q) => answerCell(h.guests, q, yesNo)),
    ];
  });
  const filename = `${event.slug}-guests.${format}`;

  let body: Buffer;
  if (format === "xlsx") {
    body = await writeXlsx(t("title"), header, rows);
  } else {
    const cell = (s: string) => `<td>${esc(s).replace(/\n/g, "<br>")}</td>`;
    body = await htmlToPdf(`<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${fontsCssUrl(["Noto Sans Sinhala", "Noto Sans Tamil"])}">
<style>
  body { font: 10pt "Helvetica Neue", Arial, "Noto Sans Sinhala", "Noto Sans Tamil", sans-serif; color: #111; }
  h1 { font-size: 14pt; margin: 0 0 4pt; } p { margin: 0 0 10pt; color: #555; }
  table { width: 100%; border-collapse: collapse; } thead { display: table-header-group; }
  th, td { border-bottom: 1px solid #ddd; padding: 4pt 6pt; text-align: left; vertical-align: top; } th { background: #f3f3f3; }
  tr { break-inside: avoid; }
</style></head><body>
<h1>${esc(event.title)} · ${esc(t("title"))}</h1>
<p>${esc(t("countTotals", listTotals(households.map((h) => ({ seatCap: h.seatCap, plusOne: h.plusOne, members: h.guests })))))}</p>
<table><thead><tr>${header.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
<tbody>${rows.map((r) => `<tr>${r.map(cell).join("")}</tr>`).join("")}</tbody></table>
</body></html>`);
  }

  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": format === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
