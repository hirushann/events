"use client";

import { Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { describe, Field, useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEFAULT_REMINDER_DAYS } from "@/lib/reminders";
import { sendRemindersNow, setReminderDays } from "./actions";

export function RemindersPanel({
  eventId,
  canEdit,
  hasDeadline,
  closed,
  days,
  scheduled,
  pendingWithEmail,
  pendingWithoutEmail,
  log,
}: {
  eventId: string;
  canEdit: boolean;
  hasDeadline: boolean;
  closed: boolean;
  days: number[];
  scheduled: boolean;
  pendingWithEmail: number;
  pendingWithoutEmail: number;
  log: { sent: number; failed: number; queued: number; recentFailures: { to: string; at: string; error: string }[] };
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
    <section className="grid gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:p-6" aria-labelledby="reminders">
      <h2 id="reminders" className="text-lg font-semibold">{t("title")}</h2>
      {!hasDeadline && <p className="text-sm text-muted-foreground">{t("needsDeadline")}</p>}
      {closed && <p className="text-sm text-muted-foreground">{t("closed")}</p>}
      <p className="text-sm text-muted-foreground">
        {t("who", { withEmail: pendingWithEmail, withoutEmail: pendingWithoutEmail })}
      </p>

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
          onClick={() => {
            if (!confirm(t("confirmNow", { count: pendingWithEmail }))) return;
            startTransition(async () => {
              const res = await sendRemindersNow(eventId);
              setNotice(res.ok ? { text: t("queued") } : { text: errorText(res.error)!, error: true });
            });
          }}
        >
          <Send aria-hidden /> {t("sendNow")}
        </Button>
        <p className="text-sm text-muted-foreground tabular-nums">{t("log", { sent: log.sent, failed: log.failed, queued: log.queued })}</p>
      </div>

      {notice && (
        <p role={notice.error ? "alert" : "status"} className={notice.error ? "text-sm text-destructive" : "text-sm text-emerald-700 dark:text-emerald-400"}>
          {notice.text}
        </p>
      )}
      {log.recentFailures.length > 0 && (
        <details className="text-sm">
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
