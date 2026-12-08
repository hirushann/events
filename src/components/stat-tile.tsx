import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** One headline number on a dashboard: icon, label, value and an optional line of context. */
export function StatTile({ icon: Icon, label, value, note }: { icon: LucideIcon; label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-3 rounded-2xl border bg-card p-4 shadow-xs sm:flex-row sm:gap-4 sm:p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-paper text-primary ring-1 ring-brass/25">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="grid min-w-0 gap-0.5">
        <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</dt>
        <dd className="font-heading text-3xl leading-tight font-semibold lining-nums">{value}</dd>
        {note && <p className="truncate text-xs text-muted-foreground">{note}</p>}
      </div>
    </div>
  );
}
