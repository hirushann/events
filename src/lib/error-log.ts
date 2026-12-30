// The admin's error log: turning a thrown value into a row that is safe to keep and show. Pure; the writing is in
// src/server/error-log.ts.

export const ERROR_SOURCES = ["PAGE", "ACTION", "ROUTE", "PROXY", "TASK"] as const;
export type ErrorSource = (typeof ERROR_SOURCES)[number];
export const ERROR_KEEP_DAYS = 90;

/** Next's `routeType` for a failed request → where the log files it. */
export const sourceOf = (routeType: string): ErrorSource => (({ render: "PAGE", action: "ACTION", route: "ROUTE", proxy: "PROXY" }) as Record<string, ErrorSource>)[routeType] ?? "ROUTE";

// redirect(), notFound() and friends travel as thrown values; they are how a page answers, not failures.
const CONTROL = /^(NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR_FALLBACK|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT_SIDE_RENDERING)/;
const digestOf = (err: unknown) => (typeof err === "object" && err !== null && "digest" in err && typeof err.digest === "string" ? err.digest : null);

export function isControlFlow(err: unknown): boolean {
  return CONTROL.test(digestOf(err) ?? "") || (err instanceof Error && CONTROL.test(err.message));
}

/**
 * Takes out what the log must not hold: passwords in connection strings, bearer tokens, guest tokens in query
 * strings, and phone numbers (guests' details belong to their hosts).
 */
export function scrub(text: string): string {
  return text
    .replace(/(\w+:\/\/)[^\s/@:]+:[^\s/@]+@/g, "$1***@")
    .replace(/\b(Bearer|Basic)\s+[\w.~+/=-]+/gi, "$1 ***")
    .replace(/([?&](?:t|token|key|secret|signature|code)=)[^&\s"']+/gi, "$1***")
    .replace(/\+?\d[\d -]{7,}\d/g, (run) => (run.replace(/\D/g, "").length >= 9 ? "[number]" : run));
}

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export type ErrorInfo = { source: ErrorSource; place?: string | null; path?: string | null; method?: string | null };

/** The row for an error, and `key`: what makes two errors "the same one" (where it came from and what it said). */
export function errorEntry(err: unknown, { source, place = null, path = null, method = null }: ErrorInfo) {
  const raw = err instanceof Error ? err.message || err.name : typeof err === "string" ? err : JSON.stringify(err) ?? String(err);
  const message = cut(scrub(raw).trim() || "Unknown error", 500);
  const stack = err instanceof Error && err.stack ? cut(scrub(err.stack), 8000) : null;
  const where = place ? cut(scrub(place), 191) : null;
  return {
    source,
    message,
    stack,
    place: where,
    path: path ? cut(path.split(/[?#]/)[0], 255) : null, // never the query string: personal links carry their token there
    method: method ? method.slice(0, 10).toUpperCase() : null,
    digest: digestOf(err)?.slice(0, 64) ?? null,
    key: [source, where ?? "", message].join("|"),
  };
}
