"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Modal panel on a native <dialog> (focus trap, Esc, backdrop for free). side="right" is a drawer; full width on phones. */
export function Sheet({
  open,
  onClose,
  title,
  closeLabel,
  side = "right",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  side?: "right" | "center";
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) {
      d?.showModal();
      // showModal() focuses the close button; start on the first field instead (React's autoFocus runs too early).
      d?.querySelector<HTMLElement>("form input, form select")?.focus();
    }
    if (!open && d?.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="sheet-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn(
        "m-0 max-h-dvh w-full max-w-none bg-background p-0 text-foreground backdrop:bg-black/40",
        side === "right" ? "ml-auto h-dvh sm:max-w-md" : "mx-auto my-auto h-dvh sm:h-fit sm:max-h-[90dvh] sm:max-w-3xl sm:rounded-xl",
      )}
    >
      {open && (
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between gap-4 border-b px-4 py-3">
            <h2 id="sheet-title" className="font-semibold">{title}</h2>
            <Button variant="ghost" size="icon-lg" onClick={onClose} aria-label={closeLabel}>
              <X aria-hidden />
            </Button>
          </header>
          <div className="flex-1 overflow-y-auto p-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}
