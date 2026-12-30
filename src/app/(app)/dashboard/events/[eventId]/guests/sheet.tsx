"use client";

import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A modal for a form (see `.sheet` in globals.css): centred on a laptop, and on a phone it rises from the bottom
 * edge and stops short of the top, so the page behind stays in sight. The title stays put while the body scrolls.
 */
export function Sheet({
  open,
  onClose,
  title,
  closeLabel,
  size = "md",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  size?: "md" | "lg";
  children: ReactNode;
}) {
  const body = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="overlay" />
        <Dialog.Popup
          // Start on the first field, not the close button. A phone would raise its keyboard over the form at once,
          // so there the modal itself takes focus.
          initialFocus={() => (window.matchMedia("(pointer: coarse)").matches ? true : (body.current?.querySelector<HTMLElement>("form input, form select") ?? true))}
          className={cn("sheet", size === "lg" && "sm:w-[min(48rem,calc(100vw-2rem))]")}
        >
          <header className="flex shrink-0 items-center justify-between gap-4 border-b py-2 pr-2 pl-5">
            <Dialog.Title className="text-lg font-semibold tracking-tight">{title}</Dialog.Title>
            <Dialog.Close render={<Button variant="ghost" size="icon-lg" aria-label={closeLabel} />}>
              <X aria-hidden />
            </Dialog.Close>
          </header>
          <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {children}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
