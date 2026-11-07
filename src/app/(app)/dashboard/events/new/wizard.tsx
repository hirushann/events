"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { describe, Field, Select, useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EventType } from "@/generated/prisma/enums";
import { COUPLE_TYPES, createEventSchema, slugify } from "@/lib/events";
import { locales } from "@/i18n/config";
import { createEvent } from "../actions";
import { SlugStatusText, useSlugStatus } from "../use-slug-status";

type FormInput = z.input<typeof createEventSchema>;
const STEPS = ["basics", "function", "share"] as const;
// Validated before leaving each step; also used to jump back to a step the server rejected.
const STEP_FIELDS = [["type", "honorees"], ["function"], ["languages", "slug"]] as const;

export function CreateEventWizard() {
  const t = useTranslations("wizard");
  const tf = useTranslations("functions");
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
      type: "WEDDING",
      honorees: ["", ""],
      function: { name: "", startsAt: "", venueName: "", venueAddress: "" },
      languages: [locale as FormInput["languages"][number]],
      slug: "",
    },
  });
  const { register, control, setValue, formState } = form;
  const { errors, isSubmitting } = formState;
  const [type, honorees, slug] = useWatch({ control, name: ["type", "honorees", "slug"] });
  const couple = COUPLE_TYPES.includes(type);
  const slugStatus = useSlugStatus(slug);

  // Suggest a slug from the names until the host types their own.
  const suggested = slugify(honorees.slice(0, couple ? 2 : 1).join(" "));
  useEffect(() => {
    if (!slugEdited) setValue("slug", suggested);
  }, [suggested, slugEdited, setValue]);

  useEffect(() => heading.current?.focus(), [step]);

  async function next() {
    if (await form.trigger(STEP_FIELDS[step])) setStep(step + 1);
  }

  async function submit() {
    setFormError(undefined);
    const values = form.getValues();
    // Raw values: the action parses them itself. Hidden partner field is dropped for non-couple types.
    const res = await createEvent({ ...values, honorees: values.honorees.slice(0, couple ? 2 : 1) });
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
      className="mx-auto grid w-full max-w-lg gap-6"
    >
      <div className="grid gap-1">
        <p className="text-sm text-muted-foreground">{t("step", { current: step + 1, total: STEPS.length })}</p>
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
            <Select {...describe("type")} {...register("type")}>
              {Object.values(EventType).map((value) => (
                <option key={value} value={value}>
                  {tTypes(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="honoree-0" label={t("honoree", { type })} error={errorText(honoreeErr)}>
            <Input className="h-10" autoComplete="off" {...describe("honoree-0", honoreeErr)} {...register("honorees.0")} />
          </Field>
          {couple && (
            <Field id="honoree-1" label={t("partner")} error={errorText(errors.honorees?.[1]?.message)}>
              <Input className="h-10" autoComplete="off" {...describe("honoree-1")} {...register("honorees.1")} />
            </Field>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">{t("functionHint")}</p>
          <Field id="fn-name" label={tf("name")} hint={tf("nameHint")} error={errorText(fnErr?.name?.message)}>
            <Input className="h-10" {...describe("fn-name", fnErr?.name?.message)} {...register("function.name")} />
          </Field>
          <Field id="fn-starts" label={tf("startsAt")} error={errorText(fnErr?.startsAt?.message)}>
            <Input
              type="datetime-local"
              className="h-10"
              {...describe("fn-starts", fnErr?.startsAt?.message)}
              {...register("function.startsAt")}
            />
          </Field>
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
            <legend className="mb-1 text-sm font-medium">{t("languages")}</legend>
            {locales.map((l) => (
              <label key={l} className="flex min-h-10 items-center gap-3 rounded-lg border px-3 text-sm">
                <input type="checkbox" value={l} className="size-4" {...register("languages")} />
                {tLang(l)}
              </label>
            ))}
            <p id="languages-hint" className="text-xs text-muted-foreground">
              {t("languagesHint")}
            </p>
            {errors.languages && (
              <p role="alert" className="text-sm text-destructive">
                {errorText(errors.languages.message)}
              </p>
            )}
          </fieldset>
          <Field id="slug" label={t("slug")} error={errorText(errors.slug?.message)}>
            <div className="flex items-center gap-1">
              <span className="text-sm text-muted-foreground">/e/</span>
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
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="flex gap-2">
        {step > 0 && (
          <Button type="button" variant="outline" size="lg" className="flex-1" onClick={() => setStep(step - 1)}>
            {t("back")}
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1" disabled={isSubmitting}>
          {step < STEPS.length - 1 ? t("next") : t("create")}
        </Button>
      </div>
    </form>
  );
}
