"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { DateTimePicker, today, usePickerLabels } from "@/components/date-time-picker";
import { Checkbox, describe, Field, Select, useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EventType } from "@/generated/prisma/enums";
import { auspiciousKind, CEREMONIES, CEREMONY_TYPES, COUPLE_TYPES, createEventSchema, slugify, type Ceremony, type WizardPrefill } from "@/lib/events";
import { cn } from "@/lib/utils";
import { locales } from "@/i18n/config";
import { createEvent } from "../actions";
import { SlugStatusText, useSlugStatus } from "../use-slug-status";

type FormInput = z.input<typeof createEventSchema>;
const STEPS = ["basics", "function", "share"] as const;
// Validated before leaving each step; also used to jump back to a step the server rejected.
const STEP_FIELDS = [["type", "ceremony", "honorees"], ["function"], ["languages", "slug"]] as const;

/** The first function's suggested name for this kind of event, as a key under wizard.firstFunction. */
function firstFunctionKey(type: string, ceremony: Ceremony | null | undefined) {
  if (type === "ENGAGEMENT") return "engagement";
  if (type === "HOMECOMING") return "homecoming";
  return type === "WEDDING" && ceremony && ceremony !== "other" ? ceremony : null;
}

export function CreateEventWizard({ prefill, templateName, title }: { prefill?: WizardPrefill; templateName?: string; title: string }) {
  const t = useTranslations("wizard");
  const tf = useTranslations("functions");
  const pickerLabels = usePickerLabels();
  const tTypes = useTranslations("events.types");
  const tLang = useTranslations("languages");
  const errorText = useErrorText();
  const locale = useLocale();
  const [step, setStep] = useState(0);
  const [slugEdited, setSlugEdited] = useState(false);
  const [formError, setFormError] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);

  const form = useForm<FormInput, unknown, z.output<typeof createEventSchema>>({
    resolver: zodResolver(createEventSchema),
    mode: "onTouched",
    defaultValues: {
      type: prefill?.type ?? "WEDDING",
      ceremony: null,
      template: prefill?.template ?? null,
      honorees: prefill?.honorees ?? ["", ""],
      function: { name: "", startsAt: "", endsAt: "", auspiciousAt: "", venueName: "", venueAddress: "" },
      languages: [...new Set([locale, prefill?.extraLanguage].filter(Boolean))] as FormInput["languages"],
      slug: "",
    },
  });
  const { register, control, setValue, formState } = form;
  const { errors, isSubmitting } = formState;
  const [type, honorees, slug, ceremony, startsAt, auspiciousAt, endsAt] = useWatch({
    control,
    name: ["type", "honorees", "slug", "ceremony", "function.startsAt", "function.auspiciousAt", "function.endsAt"],
  });
  const couple = COUPLE_TYPES.includes(type);
  const asksCeremony = CEREMONY_TYPES.includes(type);
  const auspicious = auspiciousKind(type, asksCeremony ? ceremony : null);
  const suggestedName = useRef("");
  const slugStatus = useSlugStatus(slug);

  // Suggest a slug from the names until the host types their own.
  const suggested = slugify(honorees.slice(0, couple ? 2 : 1).join(" "));
  useEffect(() => {
    if (!slugEdited) setValue("slug", suggested);
  }, [suggested, slugEdited, setValue]);

  useEffect(() => heading.current?.focus(), [step]);

  async function next() {
    if (!(await form.trigger(STEP_FIELDS[step]))) return;
    if (step === 0) {
      // Suggest the first function's name from the ceremony, unless the host already typed their own.
      const key = firstFunctionKey(type, asksCeremony ? ceremony : null);
      const name = key ? t(`firstFunction.${key}`) : "";
      const current = form.getValues("function.name");
      if (!current || current === suggestedName.current) setValue("function.name", name);
      suggestedName.current = name;
    }
    setStep(step + 1);
  }

  async function submit() {
    setFormError(undefined);
    const values = form.getValues();
    // Raw values: the action parses them itself. Hidden partner field is dropped for non-couple types.
    const res = await createEvent({
      ...values,
      honorees: values.honorees.slice(0, couple ? 2 : 1),
      ceremony: asksCeremony ? values.ceremony : null,
      function: { ...values.function, auspiciousAt: auspicious ? values.function.auspiciousAt : "" },
    });
    if (res.ok) return; // the action redirects
    const fieldErrors = Object.entries(res.fieldErrors ?? {});
    for (const [path, key] of fieldErrors) form.setError(path as never, { message: key });
    const errorStep = STEP_FIELDS.findIndex((fields) =>
      fieldErrors.some(([path]) => fields.some((f) => path === f || path.startsWith(`${f}.`))),
    );
    if (errorStep >= 0) setStep(errorStep);
    else setFormError(errorText(res.error));
  }

  const fnErr = errors.function;
  const honoreeErr = errors.honorees?.[0]?.message ?? errors.honorees?.message;

  return (
    <form
      noValidate
      onSubmit={step < STEPS.length - 1 ? (e) => (e.preventDefault(), next()) : form.handleSubmit(submit)}
      className="grid w-full max-w-xl gap-6"
    >
      <h1 className="text-4xl font-semibold">{title}</h1>
      {templateName && (
        <p role="note" className="rounded-xl border border-brass/40 bg-paper px-3 py-2 text-base">
          {t("fromTemplate", { name: templateName })}
        </p>
      )}
      <div className="grid gap-1">
        <p className="text-base text-muted-foreground">{t("step", { current: step + 1, total: STEPS.length })}</p>
        <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">
          {t(`steps.${STEPS[step]}`)}
        </h2>
        <div className="mt-2 grid grid-cols-3 gap-1" aria-hidden>
          {STEPS.map((s, i) => (
            <span key={s} className={i <= step ? "h-1 rounded bg-primary" : "h-1 rounded bg-muted"} />
          ))}
        </div>
      </div>

      {step === 0 && (
        <div className="grid gap-4">
          <Field id="type" label={t("type")}>
            <Select {...describe("type")} value={type} onChange={(e) => setValue("type", e.target.value as EventType, { shouldDirty: true, shouldValidate: true })}>
              {Object.values(EventType).map((value) => (
                <option key={value} value={value}>
                  {tTypes(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="honoree-0" label={couple ? t("firstName") : t("honoree", { type })} error={errorText(honoreeErr)}>
            <Input className="h-10" autoComplete="off" {...describe("honoree-0", honoreeErr)} {...register("honorees.0")} />
          </Field>
          {couple && (
            <>
              <div className="-my-1 flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const [first, second] = form.getValues("honorees");
                    setValue("honorees", [second ?? "", first ?? ""], { shouldDirty: true, shouldValidate: formState.isSubmitted });
                  }}
                >
                  <ArrowUpDown aria-hidden /> {t("swap")}
                </Button>
                <p className="text-sm text-muted-foreground">{t("namesHint")}</p>
              </div>
              <Field id="honoree-1" label={t("secondName")} error={errorText(errors.honorees?.[1]?.message)}>
                <Input className="h-10" autoComplete="off" {...describe("honoree-1")} {...register("honorees.1")} />
              </Field>
            </>
          )}
          {asksCeremony && (
            <fieldset className="grid gap-2" aria-describedby="ceremony-hint">
              <legend className="mb-1 text-base font-medium">{t("ceremony")}</legend>
              <p id="ceremony-hint" className="-mt-1 text-sm text-muted-foreground">
                {t("ceremonyHint")}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {CEREMONIES.map((c) => (
                  <label
                    key={c}
                    className={cn(
                      "grid cursor-pointer gap-0.5 rounded-xl border bg-card p-3 text-base transition-colors hover:border-primary/40 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                      ceremony === c && "border-primary bg-primary/5 ring-1 ring-primary",
                    )}
                  >
                    <input type="radio" value={c} className="sr-only" {...register("ceremony")} />
                    <span className="font-semibold">{t(`ceremonies.${c}.label`)}</span>
                    <span className="text-sm leading-snug text-muted-foreground">{t(`ceremonies.${c}.hint`)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="grid gap-4">
          <p className="text-base text-muted-foreground">{t("functionHint")}</p>
          <Field id="fn-name" label={tf("name")} hint={tf("nameHint")} error={errorText(fnErr?.name?.message)}>
            <Input className="h-10" {...describe("fn-name", fnErr?.name?.message)} {...register("function.name")} />
          </Field>
          <Field id="fn-starts" label={tf("startsAt")} error={errorText(fnErr?.startsAt?.message)}>
            <DateTimePicker
              {...describe("fn-starts", fnErr?.startsAt?.message)}
              value={startsAt ?? ""}
              onChange={(v) => form.setValue("function.startsAt", v, { shouldValidate: true, shouldDirty: true })}
              min={today()}
              labels={pickerLabels}
            />
          </Field>
          <Field id="fn-ends" label={tf("endsAt")} error={errorText(fnErr?.endsAt?.message)}>
            <DateTimePicker
              {...describe("fn-ends", fnErr?.endsAt?.message)}
              value={endsAt ?? ""}
              onChange={(v) => form.setValue("function.endsAt", v, { shouldValidate: true, shouldDirty: true })}
              min={(startsAt || "").slice(0, 10) || today()}
              optional
              labels={pickerLabels}
            />
          </Field>
          {auspicious && (
            <Field id="fn-auspicious" label={t(auspicious)} hint={t("auspiciousHint")} error={errorText(fnErr?.auspiciousAt?.message)}>
              <DateTimePicker
                {...describe("fn-auspicious", fnErr?.auspiciousAt?.message)}
                value={auspiciousAt ?? ""}
                onChange={(v) => form.setValue("function.auspiciousAt", v, { shouldValidate: true, shouldDirty: true })}
                min={today()}
                optional
                labels={pickerLabels}
              />
            </Field>
          )}
          <Field id="fn-venue" label={tf("venueName")} error={errorText(fnErr?.venueName?.message)}>
            <Input className="h-10" {...describe("fn-venue", fnErr?.venueName?.message)} {...register("function.venueName")} />
          </Field>
          <Field id="fn-address" label={tf("venueAddress")} error={errorText(fnErr?.venueAddress?.message)}>
            <Input
              className="h-10"
              {...describe("fn-address", fnErr?.venueAddress?.message)}
              {...register("function.venueAddress")}
            />
          </Field>
        </div>
      )}

      {step === 2 && (
        <div className="grid gap-4">
          <fieldset className="grid gap-2" aria-describedby="languages-hint">
            <legend className="mb-1 text-base font-medium">{t("languages")}</legend>
            {locales.map((l) => (
              <label key={l} className="flex min-h-10 items-center gap-3 rounded-lg border px-3 text-base">
                <Checkbox value={l}  {...register("languages")} />
                {tLang(l)}
              </label>
            ))}
            <p id="languages-hint" className="text-sm text-muted-foreground">
              {t("languagesHint")}
            </p>
            {errors.languages && (
              <p role="alert" className="text-base text-destructive">
                {errorText(errors.languages.message)}
              </p>
            )}
          </fieldset>
          <Field id="slug" label={t("slug")} error={errorText(errors.slug?.message)}>
            <div className="flex items-center gap-1">
              <span className="text-base text-muted-foreground">/e/</span>
              <Input
                className="h-10"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                {...describe("slug", errors.slug?.message)}
                {...register("slug", { onChange: () => setSlugEdited(true) })}
              />
            </div>
            <SlugStatusText status={slugStatus} />
          </Field>
        </div>
      )}

      {formError && (
        <p role="alert" className="text-base text-destructive">
          {formError}
        </p>
      )}

      <div className="flex gap-2">
        {step > 0 && (
          <Button type="button" variant="outline" size="lg" className="flex-1" onClick={() => setStep(step - 1)}>
            {t("back")}
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1" pending={isSubmitting}>
          {step < STEPS.length - 1 ? t("next") : t("create")}
        </Button>
      </div>
    </form>
  );
}
