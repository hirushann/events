"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export const PAGE_SIZE = 50;

/** One page of a long list. The page falls back to the last one when the list shrinks (a filter, a delete). */
export function usePaged<T>(rows: T[], size = PAGE_SIZE) {
  const [wanted, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(wanted, pages - 1);
  return { page, pages, setPage, size, total: rows.length, from: page * size, rows: rows.slice(page * size, (page + 1) * size) };
}

/** "51–100 of 412" with previous/next. Draws nothing when everything fits on one page. */
export function Pager({ page, pages, from, size, total, setPage, labels }: Omit<ReturnType<typeof usePaged>, "rows"> & { labels: { range: (from: number, to: number, total: number) => string; prev: string; next: string } }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={labels.range(from + 1, Math.min(from + size, total), total)} className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
      <span className="tabular-nums">{labels.range(from + 1, Math.min(from + size, total), total)}</span>
      <Button variant="outline" size="icon-lg" aria-label={labels.prev} disabled={page === 0} onClick={() => setPage(page - 1)}>
        <ChevronLeft aria-hidden />
      </Button>
      <Button variant="outline" size="icon-lg" aria-label={labels.next} disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
        <ChevronRight aria-hidden />
      </Button>
    </nav>
  );
}
