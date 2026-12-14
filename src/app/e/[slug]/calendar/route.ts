import { notFound } from "next/navigation";
import { toIcs } from "@/lib/calendar";
import { functionName, guestLocale } from "@/lib/guest-page";
import { getGuestEvent, hasGatePass } from "@/server/guest";
import { loadRsvp } from "@/server/rsvp";
import { appUrl } from "@/lib/app-url";

// GET /e/:slug/calendar?t=<token> — .ics with the functions this household is attending (all invited ones before it replies).
export async function GET(req: Request, { params }: RouteContext<"/e/[slug]/calendar">) {
  const { slug } = await params;
  const event = await getGuestEvent(slug);
  const query = new URL(req.url).searchParams;
  const state = event?.published && (await loadRsvp(event.id, query.get("t")));
  if (!event?.published) notFound();
  // ?f=<function>: one function from the Programme, for anyone who can see the page (the public link shows every
  // function; a personal link only its own; a password-protected page needs the pass or a personal link).
  const one = query.get("f");
  let ids: Set<string>;
  if (one) {
    const allowed = state ? state.functionIds.includes(one) : !event.passwordHash || (await hasGatePass(event.id, event.passwordHash));
    if (!allowed) notFound();
    ids = new Set([one]);
  } else {
    if (!state) notFound();
    const attending = new Set(state.people.flatMap((p) => Object.entries(p.responses).filter(([, r]) => r === "ATTENDING").map(([f]) => f)));
    ids = attending.size ? attending : new Set(state.functionIds);
  }
  const locale = guestLocale(query.get("l") ? [query.get("l")!] : undefined, event.languages) ?? event.languages[0];
  const items = event.functions
    .filter((f) => ids.has(f.id))
    .map((f) => ({ id: f.id, name: functionName(f, locale), startsAt: f.startsAt, endsAt: f.endsAt, location: [f.venueName, f.venueAddress].filter(Boolean).join(", ") }));
  if (!items.length) notFound();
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
