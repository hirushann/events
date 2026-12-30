import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listHref, pageRange } from "@/lib/admin";
import { cn } from "@/lib/utils";

// Pieces the admin lists share. They are plain links and a GET form, so the lists work without any client code.

export const TABLE = "w-full min-w-176 text-base";
export const THEAD = "bg-muted text-left text-xs tracking-wide text-muted-foreground uppercase";
export const TH = "px-4 py-2.5 font-medium";
export const TD = "px-4 py-3 align-top";
export const ROW = "border-t transition-colors hover:bg-muted/40";

/** Search box and, for lists with one, the status choices. */
export function ListBar({ base, q, status, statuses, labels }: { base: string; q: string; status: string | null; statuses?: { value: string; label: string }[]; labels: { search: string; placeholder: string; all: string; filter: string } }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <form action={base} role="search" className="flex w-full max-w-md gap-2">
        {status && <input type="hidden" name="status" value={status.toLowerCase()} />}
        <Input name="q" type="search" defaultValue={q} placeholder={labels.placeholder} aria-label={labels.placeholder} />
        <Button type="submit" variant="outline" size="lg">
          <Search aria-hidden /> {labels.search}
        </Button>
      </form>
      {statuses && (
        <nav aria-label={labels.filter}>
          <ul className="flex flex-wrap gap-1.5">
            {[{ value: null, label: labels.all }, ...statuses].map(({ value, label }) => (
              <li key={value ?? "all"}>
                <Link
                  href={listHref(base, { q, status: value })}
                  aria-current={status === value ? "true" : undefined}
                  className={cn("tap inline-flex rounded-full border px-3 py-1 text-sm font-medium transition-colors", status === value ? "border-primary bg-accent text-foreground" : "border-edge text-muted-foreground hover:text-foreground")}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

/** "51–100 of 240" with previous and next. */
export function PageLinks({ base, q, status, page, total, labels }: { base: string; q: string; status: string | null; page: number; total: number; labels: { range: (from: number, to: number, total: number) => string; prev: string; next: string } }) {
  const { from, to, prev, next } = pageRange(page, total);
  if (total === 0) return null;
  const link = (target: number | null, label: string, icon: ReactNode, after?: boolean) =>
    target === null ? null : (
      <Link href={listHref(base, { q, status, page: target })} className={buttonVariants({ variant: "outline", size: "lg" })}>
        {!after && icon} {label} {after && icon}
      </Link>
    );
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground tabular-nums">{labels.range(from, to, total)}</p>
      <div className="flex gap-2">
        {link(prev, labels.prev, <ChevronLeft aria-hidden />)}
        {link(next, labels.next, <ChevronRight aria-hidden />, true)}
      </div>
    </div>
  );
}

const TONE = {
  PAID: "bg-success/10 text-success ring-success/25",
  PENDING: "bg-muted text-muted-foreground ring-edge/70",
  FAILED: "bg-destructive/5 text-destructive ring-destructive/25",
  REFUNDED: "bg-muted text-muted-foreground ring-border",
} as const;

export function PaymentBadge({ status, label }: { status: keyof typeof TONE; label: string }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", TONE[status])}>{label}</span>;
}
