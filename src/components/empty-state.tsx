import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A small drawing for empty places: a lotus on still water, with the section's icon resting at its heart. */
function LotusArt({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span aria-hidden className="relative grid h-20 w-32 place-items-end justify-items-center">
      <svg viewBox="0 0 128 80" fill="none" className="absolute inset-0 size-full" strokeLinecap="round" strokeLinejoin="round">
        <g className="stroke-brass" strokeWidth="1.4">
          <path d="M64 58C42 62 24 54 14 40c18-2 38 6 50 18Z" className="fill-brass/10" />
          <path d="M64 58c22 4 40-4 50-18-18-2-38 6-50 18Z" className="fill-brass/10" />
          <path d="M64 58C46 54 34 40 32 22c16 4 28 18 32 36Z" className="fill-paper" />
          <path d="M64 58c18-4 30-18 32-36-16 4-28 18-32 36Z" className="fill-paper" />
          <path d="M64 6C52 22 52 44 64 58 76 44 76 22 64 6Z" className="fill-card" />
        </g>
        <g className="stroke-primary/35" strokeWidth="1.4">
          <path d="M22 68h84" />
          <path d="M40 75h48" />
        </g>
      </svg>
      <span className="relative mb-3 grid size-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-card">
        <Icon className="size-4" />
      </span>
    </span>
  );
}

/**
 * The one "nothing here yet" panel: a small drawing, one sentence on what goes here, and one primary action
 * (pass a single `<Button>`; a second, quieter one is allowed). `compact` sits inside a card or list.
 */
export function EmptyState({ icon, title, body, children, compact, className }: { icon: LucideIcon; title?: string; body: string; children?: ReactNode; compact?: boolean; className?: string }) {
  return (
    <div className={cn("grid justify-items-center gap-3 rounded-2xl border border-dashed bg-card/60 px-6 text-center", compact ? "py-7" : "py-12", className)}>
      <LotusArt icon={icon} />
      {title && <h2 className="font-heading text-2xl font-semibold">{title}</h2>}
      <p className="max-w-sm text-base text-muted-foreground">{body}</p>
      {children && <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
