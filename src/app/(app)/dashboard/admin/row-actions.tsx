"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { ask } from "@/components/confirm";
import { Select, useErrorText } from "@/components/form";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import type { Plan } from "@/lib/plans";
import { clearErrors, removeError, setEventPlan, setUserDisabled } from "./actions";

/** An event's plan as a menu: choosing another asks first, then moves the event to it. */
export function PlanSelect({ eventId, title, plan, names }: { eventId: string; title: string; plan: Plan; names: Record<Plan, string> }) {
  const t = useTranslations("admin");
  const errorText = useErrorText();
  const [pending, start] = useTransition();
  const change = async (next: Plan) => {
    if (next === plan || !(await ask(t("planConfirm", { event: title, plan: names[next] }), t("planChange")))) return;
    start(async () => {
      const r = await setEventPlan(eventId, next);
      toast(r.ok ? t("planChanged", { plan: names[next] }) : (errorText(r.error) ?? ""), { tone: r.ok ? "ok" : "error" });
    });
  };
  return (
    // Controlled by the saved plan, so backing out of the question leaves the menu where it was.
    <Select value={plan} disabled={pending} aria-label={t("planFor", { event: title })} className="w-36" onChange={(e) => void change(e.target.value as Plan)}>
      {(Object.keys(names) as Plan[]).map((p) => (
        <option key={p} value={p}>
          {names[p]}
        </option>
      ))}
    </Select>
  );
}

/** Disable an account, or let a disabled one back in. */
export function DisableButton({ userId, who, disabled }: { userId: string; who: string; disabled: boolean }) {
  const t = useTranslations("admin");
  const errorText = useErrorText();
  const [pending, start] = useTransition();
  const run = async () => {
    if (!disabled && !(await ask(t("disableConfirm", { who }), t("disable"), true))) return;
    start(async () => {
      const r = await setUserDisabled(userId, !disabled);
      toast(r.ok ? t(disabled ? "enabled" : "disabledDone", { who }) : (errorText(r.error) ?? ""), { tone: r.ok ? "ok" : "error" });
    });
  };
  return (
    <Button variant="outline" size="lg" pending={pending} onClick={() => void run()}>
      {t(disabled ? "enable" : "disable")}
    </Button>
  );
}

/** Take one entry out of the error log, once it has been dealt with. */
export function RemoveErrorButton({ errorId }: { errorId: string }) {
  const t = useTranslations("admin.logs");
  const errorText = useErrorText();
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      const r = await removeError(errorId);
      toast(r.ok ? t("removed") : (errorText(r.error) ?? ""), { tone: r.ok ? "ok" : "error" });
    });
  return (
    <Button variant="outline" size="lg" pending={pending} onClick={run}>
      {t("remove")}
    </Button>
  );
}

/** Empty the whole error log, after asking. */
export function ClearLogButton() {
  const t = useTranslations("admin.logs");
  const errorText = useErrorText();
  const [pending, start] = useTransition();
  const run = async () => {
    if (!(await ask(t("clearConfirm"), t("clear"), true))) return;
    start(async () => {
      const r = await clearErrors();
      toast(r.ok ? t("cleared") : (errorText(r.error) ?? ""), { tone: r.ok ? "ok" : "error" });
    });
  };
  return (
    <Button variant="outline" size="lg" pending={pending} onClick={() => void run()}>
      {t("clear")}
    </Button>
  );
}
