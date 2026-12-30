import { cn } from "@/lib/utils";

const TONE = {
  DRAFT: "bg-muted text-muted-foreground ring-edge/70",
  PUBLISHED: "bg-success/10 text-success ring-success/25",
  ARCHIVED: "bg-muted text-muted-foreground ring-border",
} as const;

/** An event's status as a coloured pill (label comes translated from the caller). */
export function StatusBadge({ status, label, className }: { status: keyof typeof TONE; label: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", TONE[status], className)}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
