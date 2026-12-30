import { eventHas } from "@/server/features";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { fontsCssUrl } from "@/lib/design/schema";
import { catererReport } from "@/lib/rsvp-stats";
import { requireEventAccess } from "@/server/access";
import { htmlToPdf } from "@/server/render";
import { loadEventRsvpData } from "@/server/rsvp";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// GET /api/events/:eventId/caterer/:functionId — one-page caterer brief: headcount, meal counts, dietary notes, who's coming.
export async function GET(_req: Request, { params }: RouteContext<"/api/events/[eventId]/caterer/[functionId]">) {
  const { eventId, functionId } = await params;
  const { event } = await requireEventAccess(eventId);
  if (!(await eventHas(event.plan, "caterer"))) return new Response("The caterer report is not part of this event's plan.", { status: 402 });
  const data = await loadEventRsvpData(event.id);
  const fn = data.functions.find((f) => f.id === functionId);
  if (!fn) notFound();
  const [t, tGuests, format] = await Promise.all([getTranslations("rsvpDashboard.caterer"), getTranslations("guests"), getFormatter()]);
  const r = catererReport(data.households, fn.id, data.questions, [tGuests("yes"), tGuests("no")]);
  const when = format.dateTime(fn.startsAt, { dateStyle: "full", timeStyle: "short", timeZone: event.timezone });
  const generated = format.dateTime(new Date(), { dateStyle: "medium", timeStyle: "short", timeZone: event.timezone });

  const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${fontsCssUrl(["Noto Sans Sinhala", "Noto Sans Tamil"])}">
<style>
  body { font: 10.5pt "Helvetica Neue", Arial, "Noto Sans Sinhala", "Noto Sans Tamil", sans-serif; color: #111; }
  h1 { font-size: 16pt; margin: 0; } h2 { font-size: 12pt; margin: 18pt 0 6pt; } .muted { color: #555; }
  .big { display: flex; gap: 24pt; margin-top: 12pt; } .big div { border: 1px solid #ccc; border-radius: 6pt; padding: 8pt 12pt; }
  .big b { display: block; font-size: 22pt; }
  table { width: 100%; border-collapse: collapse; } th, td { border-bottom: 1px solid #ddd; padding: 4pt 6pt; text-align: left; vertical-align: top; }
  td.n { text-align: right; width: 4em; } tr { break-inside: avoid; }
</style></head><body>
<h1>${esc(event.title)} · ${esc(fn.name)}</h1>
<p class="muted">${esc(when)} · ${esc(t("generated", { date: generated }))}</p>
<div class="big">
  <div>${esc(t("total"))}<b>${r.headcount.total}</b></div>
  <div>${esc(t("adults"))}<b>${r.headcount.adults}</b></div>
  <div>${esc(t("children"))}<b>${r.headcount.children}</b></div>
</div>
${r.meals
  .map(
    (m) => `<h2>${esc(m.question.label)}</h2><table>${m.counts.map((c) => `<tr><td>${esc(c.option)}</td><td class="n">${c.count}</td></tr>`).join("")}
<tr><td class="muted">${esc(t("noAnswer"))}</td><td class="n muted">${m.total - m.answered}</td></tr></table>`,
  )
  .join("")}
<h2>${esc(t("notes"))}</h2>
${r.notes.length ? `<table>${r.notes.map((n) => `<tr><td>${esc(n.name)} <span class="muted">(${esc(n.household)})</span></td><td>${esc(n.text)}</td></tr>`).join("")}</table>` : `<p class="muted">${esc(t("noNotes"))}</p>`}
<h2>${esc(t("guests"))}</h2>
<table>${r.byHousehold.map((h) => `<tr><td>${esc(h.household)}</td><td>${esc(h.names.join(", "))}</td><td class="n">${h.names.length}</td></tr>`).join("")}</table>
</body></html>`;

  const body = await htmlToPdf(html);
  const fileName = fn.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "function";
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${event.slug}-caterer-${fileName}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
