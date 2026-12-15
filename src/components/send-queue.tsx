"use client";

import { Check, MessageCircle, SkipForward } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";

export type QueueItem = { id: string; name: string; href: string };

/**
 * "Send next": walks the host through one WhatsApp message per household. Each tap opens that household's
 * prefilled chat (wa.me) in a new tab, records it through `onSent`, and moves on to the next name.
 * Labels come from the caller, so this works in any section's message namespace.
 */
export function SendQueue({
  items,
  onSent,
  labels: l,
}: {
  items: QueueItem[];
  onSent: (id: string) => void;
  labels: { title: string; hint: string; next: (name: string) => string; skip: string; left: (count: number) => string; done: string; startOver: string };
}) {
  // Ids handled in this visit (sent or skipped); the server drops sent ones from `items` on its next render.
  const [handled, setHandled] = useState<Set<string>>(new Set());
  const [sentHere, setSentHere] = useState(0);
  const left = items.filter((i) => !handled.has(i.id));
  const current = left[0];
  const mark = (id: string) => setHandled((s) => new Set(s).add(id));

  if (!items.length && !sentHere) return null;
  return (
    <div className="grid gap-3 rounded-xl border border-brass/40 bg-paper/60 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="grid gap-0.5">
        <p className="font-semibold">{l.title}</p>
        <p className="text-base text-muted-foreground" aria-live="polite">{current ? `${l.hint} ${l.left(left.length)}` : l.done}</p>
      </div>
      {current ? (
        <div className="flex flex-wrap gap-2">
          <a
            href={current.href}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ size: "lg" })}
            onClick={() => {
              mark(current.id);
              setSentHere((n) => n + 1);
              onSent(current.id);
            }}
          >
            <MessageCircle aria-hidden /> {l.next(current.name)}
          </a>
          <Button variant="ghost" size="lg" onClick={() => mark(current.id)}>
            <SkipForward aria-hidden /> {l.skip}
          </Button>
        </div>
      ) : items.length ? (
        <Button variant="outline" size="lg" onClick={() => setHandled(new Set())}>{l.startOver}</Button>
      ) : (
        <Check className="size-6 text-success" aria-hidden />
      )}
    </div>
  );
}
