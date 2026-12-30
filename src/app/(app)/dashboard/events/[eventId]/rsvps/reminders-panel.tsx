"use client";

import type { ReactNode } from "react";
import { ask } from "@/components/confirm";
import { MessageCircle, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { describe, Field, useErrorText } from "@/components/form";
import { SendQueue, type QueueItem } from "@/components/send-queue";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEFAULT_REMINDER_DAYS } from "@/lib/reminders";
import { logWhatsappReminder, sendRemindersNow, setReminderDays } from "./actions";

/** One household's prefilled WhatsApp reminder; opening it is recorded as a reminder. */
export function WhatsappReminder({ eventId, householdId, href, label }: { eventId: string; householdId: string; href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })} onClick={() => void logWhatsappReminder(eventId, householdId)}>
      <MessageCircle aria-hidden /> {label}
    </a>
  );
}

export function RemindersPanel({
  eventId,
  canEdit,
  hasDeadline,
  closed,
  days,
  scheduled,
  pendingWithEmail,
  pendingWithoutEmail,
  whatsapp,
  published,
  log,
  emailLock,
}: {
  eventId: string;
  canEdit: boolean;
  hasDeadline: boolean;
  closed: boolean;
  days: number[];
  scheduled: boolean;
  pendingWithEmail: number;
  pendingWithoutEmail: number;
  /** Households that have not replied, have a phone number and were not reminded on WhatsApp today. */
  whatsapp: QueueItem[];
  published: boolean;
  log: { sent: number; failed: number; queued: number; recentFailures: { to: string; at: string; error: string }[] };  /** Shown instead of the email schedule when the event's plan has no automatic reminders. */
  emailLock?: ReactNode;
}) {
  const t = useTranslations("rsvpDashboard.reminders");
  const errorText = useErrorText();
  const [value, setValue] = useState((scheduled ? days : DEFAULT_REMINDER_DAYS).join(", "));
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [pending, startTransition] = useTransition();
  const disabled = !canEdit || !hasDeadline || closed || pending;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const list = value.split(/[,\s]+/).filter(Boolean);
    startTransition(async () => {
      const res = await setReminderDays(eventId, list);
      setNotice(res.ok ? { text: list.length ? t("saved") : t("turnedOff") } : { text: errorText(res.fieldErrors ? Object.values(res.fieldErrors)[0] : res.error)!, error: true });
    });
  };

  return (
    <section className="grid gap-4 panel panel-pad" aria-labelledby="reminders">
      <h2 id="reminders" className="text-lg">{t("title")}</h2>
      {!hasDeadline && <p className="text-base text-muted-foreground">{t("needsDeadline")}</p>}
      {closed && <p className="text-base text-muted-foreground">{t("closed")}</p>}
      <p className="text-base text-muted-foreground">
        {t("who", { withEmail: pendingWithEmail, withoutEmail: pendingWithoutEmail })}
      </p>

      {canEdit && published && !closed && (
        <SendQueue
          items={whatsapp}
          onSent={(id) => void logWhatsappReminder(eventId, id)}
          labels={{
            title: t("whatsapp.title"),
            hint: t("whatsapp.hint"),
            next: (name) => t("whatsapp.next", { name }),
            skip: t("whatsapp.skip"),
            left: (count) => t("whatsapp.left", { count }),
            done: t("whatsapp.done"),
            startOver: t("whatsapp.startOver"),
          }}
        />
      )}
      <h3 className="font-semibold">{t("emailTitle")}</h3>

      {emailLock ?? (
        <>
      <form onSubmit={save} noValidate className="grid gap-2">
        <Field id="reminder-days" label={t("days")} hint={scheduled ? t("daysHint") : t("notScheduled")}>
          <div className="flex gap-2">
            <Input {...describe("reminder-days")} value={value} onChange={(e) => setValue(e.target.value)} inputMode="numeric" className="h-10 max-w-48" disabled={disabled} />
            <Button type="submit" variant="outline" size="lg" disabled={disabled}>{t("save")}</Button>
          </div>
        </Field>
      </form>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="lg"
          disabled={disabled || pendingWithEmail === 0}
          onClick={async () => {
            if (!(await ask(t("confirmNow", { count: pendingWithEmail }), t("confirmNowYes")))) return;
            startTransition(async () => {
              const res = await sendRemindersNow(eventId);
              setNotice(res.ok ? { text: t("queued") } : { text: errorText(res.error)!, error: true });
            });
          }}
        >
          <Send aria-hidden /> {t("sendNow")}
        </Button>
        <p className="text-base text-muted-foreground tabular-nums">{t("log", { sent: log.sent, failed: log.failed, queued: log.queued })}</p>
      </div>

        </>
      )}

      {notice && (
        <p role={notice.error ? "alert" : "status"} className={notice.error ? "text-base text-destructive" : "text-base text-success"}>
          {notice.text}
        </p>
      )}
      {log.recentFailures.length > 0 && (
        <details className="text-base">
          <summary className="cursor-pointer">{t("failures")}</summary>
          <ul className="mt-2 grid gap-1 text-muted-foreground">
            {log.recentFailures.map((f, i) => (
              <li key={i}>{f.at} · {f.to} · {f.error}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
