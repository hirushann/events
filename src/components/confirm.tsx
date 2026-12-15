"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

/** What the dialog says: the question, what will happen (`body`), and the verb on the button. */
export type Ask = { title: string; body?: string; confirm: string; destructive?: boolean };
type Open = Ask & { resolve: (ok: boolean) => void };
let show: ((ask: Open) => void) | null = null;

/**
 * Asks before an action that is hard to take back: `if (!(await confirmAction({...}))) return;`.
 * <ConfirmHost /> (once, in the dashboard layout) draws the dialog. Say the effect in `body`, not just "Are you sure?".
 */
export function confirmAction(ask: Ask): Promise<boolean> {
  return new Promise((resolve) => {
    if (show) show({ ...ask, resolve });
    else resolve(window.confirm([ask.title, ask.body].filter(Boolean).join("\n\n")));
  });
}

/** For messages written as "Question? What will happen.": the question becomes the title, the rest the body. */
export function ask(message: string, confirm: string, destructive = false) {
  const end = message.indexOf("?");
  const split = end > 0 && end < message.length - 1;
  return confirmAction({ title: split ? message.slice(0, end + 1) : message, body: split ? message.slice(end + 1).trim() : undefined, confirm, destructive });
}

export function ConfirmHost({ cancel }: { cancel: string }) {
  const [ask, setAsk] = useState<Open | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    show = (next) => {
      setAsk(next);
      setOpen(true);
    };
    return () => {
      show = null;
    };
  }, []);
  const answer = (ok: boolean) => {
    ask?.resolve(ok);
    setOpen(false);
  };
  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => !next && answer(false)}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-[80] bg-ink/40 backdrop-blur-[2px] transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-[80] grid w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 gap-3 rounded-2xl border bg-card p-6 shadow-float transition-all data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <AlertDialog.Title className="font-heading text-2xl font-semibold">{ask?.title}</AlertDialog.Title>
          {ask?.body && <AlertDialog.Description className="text-base text-muted-foreground">{ask.body}</AlertDialog.Description>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="lg" onClick={() => answer(false)}>
              {cancel}
            </Button>
            <Button variant={ask?.destructive ? "destructive" : "default"} size="lg" onClick={() => answer(true)}>
              {ask?.confirm}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
