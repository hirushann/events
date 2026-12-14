import { notFound } from "next/navigation";
import { toIcs } from "@/lib/calendar";
import { getGuestEvent } from "@/server/guest";
import { loadRsvp } from "@/server/rsvp";
import { appUrl } from "@/lib/app-url";

// GET /e/:slug/calendar?t=<token> — .ics with the functions this household is attending (all invited ones before it replies).
export async function GET(req: Request, { params }: RouteContext<"/e/[slug]/calendar">) {
  const { slug } = await params;
  const event = await getGuestEvent(slug);
  const state = event?.published && (await loadRsvp(event.id, new URL(req.url).searchParams.get("t")));
  if (!event || !state) notFound();

  const attending = new Set(state.people.flatMap((p) => Object.entries(p.responses).filter(([, r]) => r === "ATTENDING").map(([f]) => f)));
  const ids = attending.size ? attending : new Set(state.functionIds);
  const items = event.functions
    .filter((f) => ids.has(f.id))
    .map((f) => ({ id: f.id, name: f.name, startsAt: f.startsAt, endsAt: f.endsAt, location: [f.venueName, f.venueAddress].filter(Boolean).join(", ") }));
  const url = `${appUrl()}/e/${event.slug}`;

  return new Response(toIcs(event.title, items, url), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="${event.slug}.ics"`,
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });
}
