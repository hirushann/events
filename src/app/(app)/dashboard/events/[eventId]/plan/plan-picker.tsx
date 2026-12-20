"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { describe, Field, useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PaidPlan, Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { startCheckout } from "./actions";

export type PlanOption = { plan: PaidPlan; price: number; upgrade: number | null; limit: number | null; fits: boolean };

const BILLING = ["name", "phone"] as const;

export function PlanPicker({
  eventId,
  current,
  households,
  options,
  preferred,
  enabled,
  owner,
  defaultName,
  email,
  locked,
}: {
  eventId: string;
  current: Plan;
  households: number;
  options: PlanOption[];
  preferred: PaidPlan | null;
  enabled: boolean;
  owner: boolean;
  defaultName: string;
  /** The account email: the receipt goes there, and payments.lk gets it with the name. */
  email: string;
  /** A payment for this event is being confirmed: no second checkout until it settles. */
  locked: boolean;
}) {
  const router = useRouter();
  const t = useTranslations("plans");
  const format = useFormatter();
  const errorText = useErrorText();
  const money = (value: number) => format.number(value, { style: "currency", currency: "LKR", maximumFractionDigits: 0 });
  const buyable = options.filter((o) => o.upgrade !== null && o.fits);
  // Start on the plan picked at sign-up when it can still be bought, else the smallest one that can.
  const [selected, setSelected] = useState<PaidPlan | null>((buyable.find((o) => o.plan === preferred) ?? buyable[0])?.plan ?? null);
  const [billing, setBilling] = useState({ name: defaultName, phone: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const choice = options.find((o) => o.plan === selected);

  const pay = () =>
    startTransition(async () => {
      setErrors({});
      setFormError(undefined);
      // A dropped connection must not crash the page: keep the form and say so.
      const res = await startCheckout(eventId, { plan: selected, ...billing }).catch(() => ({ ok: false as const, error: "network", fieldErrors: undefined }));
      if (!res.ok && res.error === "alreadyPaid") {
        setFormError(errorText(res.error));
        router.refresh();
        return;
      }
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        if (!res.fieldErrors || res.fieldErrors.plan) setFormError(errorText(res.error));
        return;
      }
      setLeaving(true);
      window.location.assign(res.data.url);
    });

  return (
    <div className="grid gap-6">
      <p className="text-base text-muted-foreground">
        {t("current")}: <span className="font-semibold text-foreground">{t(`names.${current}`)}</span> · {t("households", { count: households })}
      </p>
      <ul className="grid gap-4 md:grid-cols-3">
        {options.map((o) => {
          const mine = o.plan === current;
          const included = !mine && o.upgrade === null;
          const canPick = o.upgrade !== null && o.fits && enabled && owner;
          const active = canPick && selected === o.plan;
          return (
            <li key={o.plan} className={cn("grid content-start gap-3 rounded-2xl border bg-card p-5 shadow-xs", active && "border-primary ring-2 ring-primary/20", mine && "border-brass")}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-2xl font-semibold">{t(`names.${o.plan}`)}</h3>
                {mine && <span className="rounded-full bg-brass/15 px-2.5 py-0.5 text-sm font-semibold">{t("yours")}</span>}
              </div>
              <p>
                <span className="font-heading text-3xl font-semibold lining-nums">{money(o.price)}</span> <span className="text-sm text-muted-foreground">{t("perEvent")}</span>
              </p>
              <p className="flex items-center gap-2 text-base">
                <Check className="size-4 text-success" aria-hidden /> {o.limit === null ? t("unlimited") : t("limit", { count: o.limit })}
              </p>
              {!mine && !included && o.upgrade !== null && o.upgrade !== o.price && <p className="text-base text-muted-foreground">{t("upgradePrice", { price: money(o.upgrade) })}</p>}
              {included && <p className="text-base text-muted-foreground">{t("included")}</p>}
              {!o.fits && <p className="text-base text-destructive">{t("tooSmall")}</p>}
              {canPick && (
                <Button variant={active ? "default" : "outline"} size="lg" aria-pressed={active} onClick={() => setSelected(o.plan)}>
                  {active ? t("selected") : t("choose", { plan: t(`names.${o.plan}`) })}
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      {locked ? null : !enabled ? (
        <p role="note" className="rounded-xl border bg-muted/40 px-4 py-3 text-base">{t("off")}</p>
      ) : !owner ? (
        <p role="note" className="rounded-xl border bg-muted/40 px-4 py-3 text-base">{t("ownerOnly")}</p>
      ) : !choice || choice.upgrade === null ? (
        buyable.length === 0 && current !== "FREE" && <p role="note" className="rounded-xl border bg-muted/40 px-4 py-3 text-base">{t("top")}</p>
      ) : (
        <form
          noValidate
          className="grid gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            pay();
          }}
        >
          <div className="grid gap-1">
            <h3 className="text-lg font-semibold">{t("billingTitle")}</h3>
            <p className="text-base text-muted-foreground">{t("billingHint", { email })}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {BILLING.map((name) => {
              const id = `bill-${name}`;
              const error = errorText(errors[name]);
              return (
                <div key={name}>
                  <Field id={id} label={name === "phone" ? t("phoneOptional") : t(name)} error={error}>
                    <Input
                      {...describe(id, error)}
                      className="h-10"
                      type={name === "phone" ? "tel" : "text"}
                      autoComplete={{ name: "name", phone: "tel" }[name]}
                      value={billing[name]}
                      onChange={(e) => setBilling({ ...billing, [name]: e.target.value })}
                    />
                  </Field>
                </div>
              );
            })}
          </div>
          {formError && <p role="alert" className="text-base text-destructive">{formError}</p>}
          <div className="grid gap-2">
            <Button type="submit" size="lg" className="h-11 justify-self-start px-5" pending={pending || leaving}>
              {leaving ? t("redirecting") : t("pay", { price: money(choice.upgrade) })}
            </Button>
            <p className="text-sm text-muted-foreground">{t("lkrNote")}</p>
          </div>
        </form>
      )}
    </div>
  );
}
