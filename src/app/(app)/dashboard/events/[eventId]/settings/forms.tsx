"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { describe, Field, Select, useErrorText } from "@/components/form";
import { CEREMONIES } from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Result } from "@/lib/result";
import { SlugStatusText, useSlugStatus } from "../../use-slug-status";

type Action = (input: Record<string, string>) => Promise<Result>;

// One input + Save, posting { [name]: value } to a bound Server Action.
export function SettingForm({
  action,
  name,
  label,
  hint,
  defaultValue,
  type = "text",
  clearOnSuccess,
  onValue,
  extra,
}: {
  action: Action;
  name: string;
  label: string;
  hint?: string;
  defaultValue: string;
  type?: string;
  clearOnSuccess?: boolean;
  onValue?: (value: string) => void;
  extra?: React.ReactNode;
}) {
  const t = useTranslations("eventSettings");
  const errorText = useErrorText();
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const id = `setting-${name}`;

  function submit(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      setSaved(false);
      const res = await action({ [name]: value });
      if (res.ok) {
        setError(undefined);
        setSaved(true);
        if (clearOnSuccess) setValue("");
      } else setError(errorText(res.fieldErrors?.[name] ?? res.error));
    });
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-2">
      <Field id={id} label={label} hint={hint} error={error}>
        <div className="flex gap-2">
          {extra}
          <Input
            type={type}
            className="h-10"
            autoComplete={type === "password" ? "new-password" : "off"}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              onValue?.(e.target.value);
            }}
            {...describe(id, error)}
          />
          <Button type="submit" size="lg" className="h-10" disabled={pending}>
            {t("save")}
          </Button>
        </div>
      </Field>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {saved && t("saved")}
      </p>
    </form>
  );
}

export function SlugForm({ action, current }: { action: Action; current: string }) {
  const t = useTranslations("eventSettings");
  const [slug, setSlug] = useState(current);
  const status = useSlugStatus(slug, current);
  return (
    <div className="grid gap-1">
      <SettingForm
        action={action}
        name="slug"
        label={t("slug")}
        defaultValue={current}
        onValue={setSlug}
        extra={<span className="self-center text-sm text-muted-foreground">/e/</span>}
      />
      {slug !== current && <SlugStatusText status={status} />}
    </div>
  );
}

export function DeleteEventButton({ action, title }: { action: () => Promise<Result>; title: string }) {
  const t = useTranslations("eventSettings");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <section aria-labelledby="danger-title" className="grid gap-2 rounded-xl border border-destructive/30 p-4">
      <h2 id="danger-title" className="font-semibold">{t("dangerZone")}</h2>
      <p className="text-sm text-muted-foreground">{t("deleteHint")}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button
        variant="destructive"
        size="lg"
        className="justify-self-start"
        disabled={pending}
        onClick={() =>
          confirm(t("confirmDelete", { title })) &&
          startTransition(async () => {
            const res = await action(); // redirects on success
            if (!res.ok) setError(errorText(res.error));
          })
        }
      >
        {t("delete")}
      </Button>
    </section>
  );
}

/** A checkbox that saves immediately through a bound Server Action taking a boolean. */
export function ToggleSetting({ action, label, hint, defaultChecked }: { action: (on: boolean) => Promise<Result>; label: string; hint: string; defaultChecked: boolean }) {
  const errorText = useErrorText();
  const [checked, setChecked] = useState(defaultChecked);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="grid gap-1">
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-4"
          checked={checked}
          disabled={pending}
          onChange={(e) => {
            const on = e.target.checked;
            setChecked(on);
            startTransition(async () => {
              const res = await action(on);
              if (res.ok) return setError(undefined);
              setChecked(!on);
              setError(errorText(res.error));
            });
          }}
        />
        <span className="grid gap-1">
          <span className="font-medium">{label}</span>
          <span className="text-muted-foreground">{hint}</span>
        </span>
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

/** Ceremony style for weddings and engagements; saves as soon as it changes. */
export function CeremonySetting({ action, current }: { action: Action; current: string }) {
  const t = useTranslations("eventSettings");
  const tw = useTranslations("wizard");
  const errorText = useErrorText();
  const [state, setState] = useState<{ saved?: boolean; error?: string }>({});
  const [pending, startTransition] = useTransition();
  return (
    <Field id="setting-ceremony" label={tw("ceremony")} hint={t("ceremonyHint")} error={state.error}>
      <Select
        {...describe("setting-ceremony", state.error)}
        defaultValue={current}
        disabled={pending}
        onChange={(e) => {
          const ceremony = e.target.value;
          startTransition(async () => {
            const res = await action({ ceremony });
            setState(res.ok ? { saved: true } : { error: errorText(res.error) });
          });
        }}
      >
        <option value="">{t("ceremonyUnset")}</option>
        {CEREMONIES.map((c) => (
          <option key={c} value={c}>
            {tw(`ceremonies.${c}.label`)}
          </option>
        ))}
      </Select>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {state.saved && t("saved")}
      </p>
    </Field>
  );
}
