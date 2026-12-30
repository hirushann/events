// The platform admin's lists (users, events, payments): reading ?q=&status=&page= and building links back.

export const ADMIN_PAGE_SIZE = 50;

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

/** What a list page was asked for. Anything malformed falls back to "everything, first page". */
export function listQuery<S extends string>(params: Params, statuses: readonly S[] = []) {
  const q = one(params.q).trim().slice(0, 100);
  const n = /^\d{1,6}$/.test(one(params.page)) ? Number(one(params.page)) : 1;
  const page = Math.max(1, n);
  const raw = one(params.status).toUpperCase();
  const status = (statuses as readonly string[]).includes(raw) ? (raw as S) : null;
  return { q, status, page, skip: (page - 1) * ADMIN_PAGE_SIZE, take: ADMIN_PAGE_SIZE };
}

/** A link to the same list with these choices; defaults are left out of the address. */
export function listHref(base: string, { q = "", status = null, page = 1 }: { q?: string; status?: string | null; page?: number }) {
  const search = new URLSearchParams();
  if (q) search.set("q", q);
  if (status) search.set("status", status.toLowerCase());
  if (page > 1) search.set("page", String(page));
  const query = search.toString();
  return query ? `${base}?${query}` : base;
}

/** "51–100 of 240": the rows a page shows, and whether there is a page either side. */
export function pageRange(page: number, total: number, size = ADMIN_PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(total / size));
  const from = total === 0 ? 0 : Math.min((page - 1) * size + 1, total);
  const to = Math.min(page * size, total);
  return { from, to, pages, prev: page > 1 ? Math.min(page - 1, pages) : null, next: page < pages ? page + 1 : null };
}

/**
 * How many of `dates` fall on each of the last `days` days in Sri Lanka, oldest first and ending today:
 * `[{ day: "2026-12-30", count: 3 }, …]`.
 */
export function dailyCounts(dates: Date[], days: number, now = new Date()): { day: string; count: number }[] {
  const key = (d: Date) => new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10); // Asia/Colombo, no DST
  const counts = new Map<string, number>();
  for (const d of dates) counts.set(key(d), (counts.get(key(d)) ?? 0) + 1);
  return Array.from({ length: days }, (_, i) => {
    const day = key(new Date(now.getTime() - (days - 1 - i) * 86_400_000));
    return { day, count: counts.get(day) ?? 0 };
  });
}
