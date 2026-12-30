import { planInfo } from "@/server/settings";
import { notFound, redirect } from "next/navigation";
import { requireEventAccess } from "@/server/access";
import { loadEventDesign } from "@/server/designs";
import { downloadsLocked } from "@/server/paymentslk";
import { getRender } from "@/server/render";

// GET /api/events/:eventId/design/png|pdf[?d=designId&page=n] — download a design: PNG of one page (default the
// first) or a PDF of every page. Without ?d it's the invitation card. Cached in R2 when configured.
export async function GET(req: Request, { params }: RouteContext<"/api/events/[eventId]/design/[format]">) {
  const { eventId, format } = await params;
  if (format !== "png" && format !== "pdf") notFound();
  const { event } = await requireEventAccess(eventId);
  // Free events design and preview only; the files are part of a plan (the buttons lead to the Plan page).
  if (downloadsLocked(event.plan, await planInfo())) return new Response("A plan is needed to download this design.", { status: 402 });
  const q = new URL(req.url).searchParams;
  const loaded = await loadEventDesign(event, q.get("d"));
  if (!loaded) notFound();
  const page = Math.max(0, Number.parseInt(q.get("page") ?? "0", 10) || 0);
  const name = `${event.slug}-${loaded.row.format.replace(/_/g, "-")}${format === "png" && page ? `-${page + 1}` : ""}`;

  const render = await getRender(loaded.row, loaded.data, format, name, page);
  if (!render) notFound();
  if (!render.body) redirect(render.url!); // cached copy; stored with Content-Disposition: attachment
  return new Response(new Uint8Array(render.body), {
    headers: {
      "content-type": format === "png" ? "image/png" : "application/pdf",
      "content-disposition": `attachment; filename="${name}.${format}"`,
      "cache-control": "private, no-store",
    },
  });
}
