"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { ask } from "@/components/confirm";
import { DateTimePicker, usePickerLabels } from "@/components/date-time-picker";
import { Checkbox, describe, Field, Select, useErrorText } from "@/components/form";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FEATURES, PAID_PLANS, type Feature, type PaidPlan, type PlanFeatures } from "@/lib/plans";
import type { Result } from "@/lib/result";
import { createCoupon, savePlans, saveSite, setCouponActive, setTemplateActive } from "./actions";

const section = "panel panel-split";

/** Runs a save: toast when it worked, field messages and a notice when it did not. */
function useSave(done: string) {
  const errorText = useErrorText();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string>();
  const [pending, start] = useTransition();
  const save = (action: () => Promise<Result>) =>
    start(async () => {
      const r = await action();
      setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
      // A message beside the field says enough; the line under the form is for failures that belong to no field.
      setFailed(r.ok || Object.keys(r.fieldErrors ?? {}).length ? undefined : errorText(r.error));
      if (r.ok) toast(done);
    });
  // Editing a field clears its message.
  const edited = (name: string) => setErrors((e) => (e[name] ? { ...e, [name]: "" } : e));
  return { errors, failed, pending, save, edited, errorText };
}

type PlanValues = Record<PaidPlan, { LKR: string; USD: string; households: string; features: PlanFeatures }>;
const FIELDS = ["LKR", "USD", "households"] as const;

/** Price and household limit of each paid plan. A blank limit means no limit. */
export function PlansForm({ initial, names, featureNames }: { initial: PlanValues; names: Record<PaidPlan, string>; featureNames: Record<Feature, string> }) {
  const t = useTranslations("admin.plans");
  const [values, setValues] = useState(initial);
  const { errors, failed, pending, save, edited, errorText } = useSave(t("saved"));
  // A larger plan includes everything a smaller one has: switching on carries upward, switching off carries downward.
  const toggle = (plan: PaidPlan, feature: Feature, on: boolean) =>
    setValues((v) => {
      const at = PAID_PLANS.indexOf(plan);
      const next = { ...v };
      PAID_PLANS.forEach((p, i) => {
        if (on ? i >= at : i <= at) next[p] = { ...next[p], features: { ...next[p].features, [feature]: on } };
      });
      return next;
    });
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save(() => savePlans(values));
      }}
    >
      {PAID_PLANS.map((plan) => (
        <section key={plan} aria-labelledby={`plan-${plan}`} className={section}>
          <h2 id={`plan-${plan}`} className="text-lg">{names[plan]}</h2>
          <div className="grid max-w-lg items-start gap-4 sm:grid-cols-3">
            {FIELDS.map((field) => {
              const name = `${plan}.${field}`;
              const id = `f-${plan}-${field}`;
              const err = errorText(errors[name]);
              return (
                <Field key={field} id={id} label={t(field)} hint={field === "households" ? t("householdsHint") : undefined} error={err}>
                  <Input
                    {...describe(id, err)}
                    inputMode="numeric"
                    autoComplete="off"
                    value={values[plan][field]}
                    onChange={(e) => {
                      edited(name);
                      setValues((v) => ({ ...v, [plan]: { ...v[plan], [field]: e.target.value } }));
                    }}
                  />
                </Field>
              );
            })}
          </div>
        </section>
      ))}
      <section aria-labelledby="plan-features" className={section}>
        <div className="grid content-start gap-1">
          <h2 id="plan-features" className="text-lg">{t("features")}</h2>
          <p className="text-base text-muted-foreground">{t("featuresHint")}</p>
        </div>
        <div className="max-w-lg overflow-x-auto">
          <table className="w-full text-base">
            <thead>
              <tr className="text-left text-xs tracking-wide text-muted-foreground uppercase">
                <th className="py-2 pr-3 font-medium">{t("feature")}</th>
                {PAID_PLANS.map((plan) => (
                  <th key={plan} className="px-2 py-2 text-center font-medium">{names[plan]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FEATURES.map((feature) => (
                <tr key={feature} className="border-t">
                  <th scope="row" className="py-2.5 pr-3 text-left font-normal">{featureNames[feature]}</th>
                  {PAID_PLANS.map((plan) => (
                    <td key={plan} className="px-2 py-2.5 text-center">
                      <Checkbox aria-label={`${featureNames[feature]}: ${names[plan]}`} checked={values[plan].features[feature]} onChange={(e) => toggle(plan, feature, e.target.checked)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {failed && <p role="alert" className="notice notice-error">{failed}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" pending={pending}>{t("save")}</Button>
        <p className="text-sm text-muted-foreground">{t("effect")}</p>
      </div>
    </form>
  );
}

/** Support contact and whether new accounts can be created. */
export function SiteForm({ initial, fallback }: { initial: { whatsapp: string; email: string; signupsOpen: boolean }; /** From the server's environment, used while nothing is set here. */ fallback: { whatsapp: string; email: string } }) {
  const t = useTranslations("admin.site");
  const [values, setValues] = useState(initial);
  const { errors, failed, pending, save, edited, errorText } = useSave(t("saved"));
  const text = (name: "whatsapp" | "email", type: string) => {
    const id = `f-${name}`;
    const err = errorText(errors[`support.${name}`]);
    return (
      <Field id={id} label={t(name)} hint={t(`${name}Hint`)} error={err}>
        <Input
          {...describe(id, err)}
          type={type}
          autoComplete="off"
          placeholder={fallback[name]}
          value={values[name]}
          onChange={(e) => {
            edited(`support.${name}`);
            setValues((v) => ({ ...v, [name]: e.target.value }));
          }}
        />
      </Field>
    );
  };
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save(() => saveSite({ support: { whatsapp: values.whatsapp, email: values.email }, signupsOpen: values.signupsOpen }));
      }}
    >
      <section aria-labelledby="site-support" className={section}>
        <div className="grid content-start gap-1">
          <h2 id="site-support" className="text-lg">{t("support")}</h2>
          <p className="text-sm text-muted-foreground">{t("supportHint")}</p>
        </div>
        <div className="grid max-w-lg gap-4">
          {text("whatsapp", "tel")}
          {text("email", "email")}
        </div>
      </section>
      <section aria-labelledby="site-signups" className={section}>
        <div className="grid content-start gap-1">
          <h2 id="site-signups" className="text-lg">{t("signups")}</h2>
          <p className="text-sm text-muted-foreground">{t("signupsHint")}</p>
        </div>
        <label className="flex max-w-lg items-start gap-3 text-base">
          <Checkbox className="mt-0.5" checked={values.signupsOpen} onChange={(e) => setValues((v) => ({ ...v, signupsOpen: e.target.checked }))} />
          {t("signupsOpen")}
        </label>
      </section>
      {failed && <p role="alert" className="notice notice-error">{failed}</p>}
      <div>
        <Button type="submit" size="lg" pending={pending}>{t("save")}</Button>
      </div>
    </form>
  );
}

/** Hide a template from the gallery, or show it again. */
export function TemplateToggle({ templateId, name, active }: { templateId: string; name: string; active: boolean }) {
  const t = useTranslations("admin.catalogue");
  const errorText = useErrorText();
  const [pending, start] = useTransition();
  const run = async () => {
    if (active && !(await ask(t("hideConfirm", { name }), t("hide")))) return;
    start(async () => {
      const r = await setTemplateActive(templateId, !active);
      toast(r.ok ? t(active ? "hidden" : "shown", { name }) : (errorText(r.error) ?? ""), { tone: r.ok ? "ok" : "error" });
    });
  };
  return (
    <Button variant="outline" size="lg" pending={pending} onClick={() => void run()}>
      {t(active ? "hide" : "show")}
    </Button>
  );
}

const NEW_COUPON = { code: "", kind: "PERCENT", value: "", maxUses: "", expires: "" };

/** Make a coupon: a code, what it takes off, and optionally how many times and until when it works. */
export function CouponForm({ today }: { today: string }) {
  const t = useTranslations("admin.coupons");
  const picker = usePickerLabels();
  const [values, setValues] = useState(NEW_COUPON);
  const { errors, failed, pending, save, edited, errorText } = useSave(t("created"));
  const set = (name: keyof typeof NEW_COUPON, value: string) => {
    edited(name);
    setValues((v) => ({ ...v, [name]: value }));
  };
  const text = (name: "code" | "value" | "maxUses", label: string, hint?: string, numeric = true) => {
    const id = `c-${name}`;
    const err = errorText(errors[name]);
    return (
      <Field id={id} label={label} hint={hint} error={err}>
        <Input {...describe(id, err)} inputMode={numeric ? "numeric" : undefined} autoComplete="off" autoCapitalize={numeric ? undefined : "characters"} value={values[name]} onChange={(e) => set(name, e.target.value)} />
      </Field>
    );
  };
  return (
    <form
      aria-labelledby="coupon-new"
      className={section}
      onSubmit={(e) => {
        e.preventDefault();
        save(async () => {
          const r = await createCoupon(values);
          if (r.ok) setValues(NEW_COUPON);
          return r;
        });
      }}
    >
      <div className="grid content-start gap-1">
        <h2 id="coupon-new" className="text-lg">{t("new")}</h2>
        <p className="text-sm text-muted-foreground">{t("newHint")}</p>
      </div>
      <div className="grid max-w-lg gap-4">
        {text("code", t("code"), t("codeHint"), false)}
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field id="c-kind" label={t("kind")}>
            <Select id="c-kind" value={values.kind} onChange={(e) => set("kind", e.target.value)}>
              <option value="PERCENT">{t("percent")}</option>
              <option value="FIXED">{t("fixed")}</option>
            </Select>
          </Field>
          {text("value", values.kind === "PERCENT" ? t("valuePercent") : t("valueFixed"))}
        </div>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          {text("maxUses", t("maxUses"), t("maxUsesHint"))}
          <Field id="c-expires" label={t("expires")} hint={t("expiresHint")} error={errorText(errors.expires)}>
            <DateTimePicker id="c-expires" dateOnly optional min={today} labels={{ ...picker, placeholder: t("pickDay") }} value={values.expires} onChange={(v) => set("expires", v)} />
          </Field>
        </div>
        {failed && <p role="alert" className="notice notice-error">{failed}</p>}
        <div>
          <Button type="submit" size="lg" pending={pending}>{t("create")}</Button>
        </div>
      </div>
    </form>
  );
}

/** Switch a coupon off, or back on. */
export function CouponToggle({ couponId, code, active }: { couponId: string; code: string; active: boolean }) {
  const t = useTranslations("admin.coupons");
  const errorText = useErrorText();
  const [pending, start] = useTransition();
  const run = async () => {
    if (active && !(await ask(t("offConfirm", { code }), t("turnOff")))) return;
    start(async () => {
      const r = await setCouponActive(couponId, !active);
      toast(r.ok ? t(active ? "turnedOff" : "turnedOn", { code }) : (errorText(r.error) ?? ""), { tone: r.ok ? "ok" : "error" });
    });
  };
  return (
    <Button variant="outline" size="lg" pending={pending} onClick={() => void run()}>
      {t(active ? "turnOff" : "turnOn")}
    </Button>
  );
}
