"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";

// A tiny toast: toast("Saved") from any client component; <Toaster /> (once, in the dashboard layout) shows it.
// With an action ("Undo") it stays longer and the action runs once.
type Options = { action?: { label: string; run: () => void }; tone?: "ok" | "error" };
type Item = { id: number; text: string } & Options;
const listeners = new Set<(item: Item) => void>();
let nextId = 0;

export function toast(text: string, options: Options = {}) {
  const item = { id: ++nextId, text, ...options };
  listeners.forEach((l) => l(item));
}

export function Toaster() {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    const add = (item: Item) => {
      setItems((list) => [...list, item]);
      setTimeout(() => setItems((list) => list.filter((x) => x.id !== item.id)), item.action ? 8000 : 3500);
    };
    listeners.add(add);
    return () => void listeners.delete(add);
  }, []);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[95] grid justify-items-center gap-2 px-4 md:bottom-6">
      {items.map((item) => (
        <p key={item.id} className="pointer-events-auto flex items-center gap-2 rounded-full bg-plum px-4 py-2.5 text-base font-medium text-rice shadow-raised animate-in fade-in slide-in-from-bottom-2">
          {item.tone === "error" ? <CircleAlert className="size-4 text-petal" aria-hidden /> : <CircleCheck className="size-4 text-flame" aria-hidden />}
          {item.text}
          {item.action && (
            <button
              type="button"
              className="ml-1 rounded-full px-2 py-0.5 font-semibold text-flame underline underline-offset-4 outline-none hover:text-rice focus-visible:ring-2 focus-visible:ring-flame"
              onClick={() => {
                setItems((list) => list.filter((x) => x.id !== item.id));
                item.action?.run();
              }}
            >
              {item.action.label}
            </button>
          )}
        </p>
      ))}
    </div>
  );
}
