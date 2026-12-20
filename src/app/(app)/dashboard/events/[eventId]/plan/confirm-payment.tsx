"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { confirmPayment } from "./actions";

// While a payment the host just returned from is PENDING: asks the server to read it from payments.lk now and then
// every few seconds (only while the tab is visible), and reloads the page once it is settled.
// After a minute without an answer it says so plainly, with the support contact, instead of spinning forever.
export function ConfirmPayment({
  eventId,
  paymentId,
  label,
  slow,
  support,
  supportLabel,
}: {
  eventId: string;
  paymentId: string;
  label: string;
  slow: string;
  support: { href: string; label: string } | null;
  supportLabel: string;
}) {
  const router = useRouter();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), 60_000);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    let stopped = false;
    let checks = 0;
    const check = async () => {
      // Give up after ~10 minutes: an abandoned checkout closes by itself, and the webhook still settles a late one.
      if (document.visibilityState !== "visible" || ++checks > 150) return;
      const res = await confirmPayment(eventId, paymentId).catch(() => null);
      if (!stopped && res?.ok && res.data.status !== "PENDING") {
        stopped = true;
        router.refresh();
      }
    };
    void check();
    const id = setInterval(() => void check(), 4000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [eventId, paymentId, router]);
  return (
    <div className="grid gap-1">
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <span aria-hidden className="size-2 animate-pulse rounded-full bg-emerald-500 motion-reduce:animate-none" />
        {label}
      </p>
      {late && (
        <p className="text-base">
          {slow}{" "}
          {support && (
            <a href={support.href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">
              {supportLabel}
            </a>
          )}
        </p>
      )}
    </div>
  );
}
