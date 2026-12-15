import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A friendly "nothing here yet" panel: icon, a line on what goes here, and the actions that fill it. */
export function EmptyState({ icon: Icon, title, body, children, className }: { icon: LucideIcon; title?: string; body: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("grid justify-items-center gap-3 rounded-2xl border border-dashed bg-card/60 px-6 py-12 text-center", className)}>
      <span className="grid size-14 place-items-center rounded-full bg-paper ring-1 ring-brass/30">
        <Icon className="size-6 text-brass" aria-hidden />
      </span>
      {title && <h2 className="font-heading text-2xl font-semibold">{title}</h2>}
      <p className="max-w-sm text-base text-muted-foreground">{body}</p>
      {children && <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
