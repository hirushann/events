import "server-only";
import { db } from "./db";

// Existence check for /e/<slug>[/<lang>] in the proxy, so unknown events and languages get a real 404 status
// (the page itself can't: Next streams the route's App Shell with 200 before the page runs).
// Found events are remembered briefly so guest page views rarely hit the database; misses are always re-checked,
// so a newly created event works at once. A renamed or deleted event may still pass for up to a minute (the page
// then shows its own not-found message).

const TTL_MS = 60_000;
const known = new Map<string, { languages: string[]; until: number }>();

export async function guestRouteExists(slug: string, lang: string | null, now = Date.now()): Promise<boolean> {
  let entry = known.get(slug);
  if (!entry || entry.until < now) {
    const event = await db.event.findFirst({ where: { slug, deletedAt: null, status: { not: "ARCHIVED" } }, select: { languages: true } });
    if (!event) {
      known.delete(slug);
      return false;
    }
    const languages = (Array.isArray(event.languages) ? event.languages : []).filter((l): l is string => typeof l === "string");
    entry = { languages: languages.length ? languages : ["en"], until: now + TTL_MS };
    if (known.size > 5000) known.clear();
    known.set(slug, entry);
  }
  // The default (first) language has no URL segment, so it's only valid without one; matches guestLocale().
  return lang === null || entry.languages.includes(lang);
}
