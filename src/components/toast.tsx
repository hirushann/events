"use client";

import { CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";

// A tiny toast: toast("Saved") from any client component; <Toaster /> (once, in the dashboard layout) shows it.
type Item = { id: number; text: string };
const listeners = new Set<(item: Item) => void>();
let nextId = 0;

export function toast(text: string) {
  const item = { id: ++nextId, text };
  listeners.forEach((l) => l(item));
}

export function Toaster() {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    const add = (item: Item) => {
      setItems((list) => [...list, item]);
      setTimeout(() => setItems((list) => list.filter((x) => x.id !== item.id)), 3500);
    };
    listeners.add(add);
    return () => void listeners.delete(add);
  }, []);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] grid justify-items-center gap-2 px-4 md:bottom-6">
      {items.map((item) => (
        <p key={item.id} className="flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-base font-medium text-paper shadow-lg animate-in fade-in slide-in-from-bottom-2">
          <CircleCheck className="size-4 text-brass" aria-hidden /> {item.text}
        </p>
      ))}
    </div>
  );
}
