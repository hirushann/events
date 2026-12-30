import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** One headline number on a dashboard: icon, label, value and an optional line of context. */
export function StatTile({ icon: Icon, label, value, note }: { icon: LucideIcon; label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="panel relative grid min-w-0 content-start gap-1 p-4 sm:p-5">
      <Icon className="absolute top-4 right-4 size-4 text-muted-foreground/60 sm:top-5 sm:right-5" aria-hidden />
      <dt className="pr-6 text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="text-3xl font-semibold tracking-tight tabular-nums">{value}</dd>
      {note && <p className="text-sm wrap-anywhere text-muted-foreground">{note}</p>}
    </div>
  );
}
