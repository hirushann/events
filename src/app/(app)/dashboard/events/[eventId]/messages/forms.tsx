"use client";

import { ask } from "@/components/confirm";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Checkbox, describe, Field, useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MessagingSchedule } from "@/lib/messaging";
import { requestCredits, setMessagingSchedule } from "./actions";

function Notice({ notice }: { notice?: { text: string; error?: boolean } }) {
  return notice ? <p role={notice.error ? "alert" : "status"} className={notice.error ? "text-base text-destructive" : "text-base text-emerald-700 dark:text-emerald-400"}>{notice.text}</p> : null;
}

export function CreditPacks({ eventId, packs }: { eventId: string; packs: { id: string; credits: number; price: string }[] }) {
  const t = useTranslations("messages");
  const errorText = useErrorText();
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-2">
      <p className="text-base font-medium">{t("buy")}</p>
      <div className="flex flex-wrap gap-2">
        {packs.map((p) => (
          <Button
            key={p.id}
            variant="outline"
            size="lg"
            disabled={pending}
            onClick={async () =>
              (await ask(t("confirmBuy", { credits: p.credits, price: p.price }), t("confirmBuyYes"))) &&
              start(async () => {
                const res = await requestCredits(eventId, p.id);
                setNotice(res.ok ? { text: t("requested") } : { text: errorText(res.error)!, error: true });
              })
            }
          >
            {t("pack", { credits: p.credits, price: p.price })}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{t("buyHint")}</p>
      <Notice notice={notice} />
    </div>
  );
}

export function ScheduleForm({ eventId, canEdit, hasDeadline, initial }: { eventId: string; canEdit: boolean; hasDeadline: boolean; initial: MessagingSchedule }) {
  const t = useTranslations("messages");
  const errorText = useErrorText();
  const [days, setDays] = useState(initial.reminderDays.join(", "));
  const [dayBefore, setDayBefore] = useState(initial.dayBefore);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-3"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await setMessagingSchedule(eventId, { reminderDays: days.split(/[,\s]+/).filter(Boolean), dayBefore });
          setNotice(res.ok ? { text: t("scheduleSaved") } : { text: errorText(Object.values(res.fieldErrors ?? {})[0] ?? res.error)!, error: true });
        });
      }}
    >
      <Field id="wa-days" label={t("reminderDays")} hint={hasDeadline ? t("reminderDaysHint") : t("needsDeadline")}>
        <Input {...describe("wa-days")} value={days} onChange={(e) => setDays(e.target.value)} inputMode="numeric" placeholder="14, 7, 2" className="h-10 max-w-48" disabled={!canEdit} />
      </Field>
      <label className="flex items-start gap-2 text-base">
        <Checkbox className="mt-0.5" checked={dayBefore} disabled={!canEdit} onChange={(e) => setDayBefore(e.target.checked)} />
        <span>
          <span className="font-medium">{t("dayBefore")}</span>
          <br />
          <span className="text-muted-foreground">{t("dayBeforeHint")}</span>
        </span>
      </label>
      <Notice notice={notice} />
      {canEdit && <Button type="submit" size="lg" className="justify-self-start" pending={pending}>{t("save")}</Button>}
    </form>
  );
}
