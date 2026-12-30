"use client";

import { EmptyState } from "@/components/empty-state";
import { toast } from "@/components/toast";
import { ask } from "@/components/confirm";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, CalendarDays, MapPin, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { DateTimePicker, today, usePickerLabels } from "@/components/date-time-picker";
import { describe, Field, Textarea, useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { functionSchema, type FunctionInput } from "@/lib/events";
import type { Result } from "@/lib/result";
import { createFunction, deleteFunction, reorderFunctions, updateFunction } from "../actions";

export type FunctionRow = {
  id: string;
  when: string;
  auspicious: string | null;
  values: Required<{ [K in keyof FunctionInput]: string }>;
};

const EMPTY: FunctionRow["values"] = {
  name: "", nameSi: "", nameTa: "", startsAt: "", endsAt: "", auspiciousAt: "", venueName: "", venueAddress: "", mapUrl: "", dressCode: "", notes: "",
};

export function FunctionsEditor({ eventId, functions, canEdit, languages }: { eventId: string; functions: FunctionRow[]; canEdit: boolean; /** The event's guest languages: a Sinhala / Tamil name is asked for when guests can read the page in it. */ languages: readonly string[] }) {
  const t = useTranslations("functions");
  const errorText = useErrorText();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  /** `done`: what to say in a toast when it worked. */
  const run = (action: () => Promise<Result>, done?: string) =>
    startTransition(async () => {
      setError(undefined);
      const res = await action();
      if (!res.ok) setError(errorText(res.error));
      else if (done) toast(done);
    });

  const move = (index: number, by: -1 | 1) => {
    const ids = functions.map((f) => f.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    run(() => reorderFunctions(eventId, ids));
  };

  return (
    <section aria-labelledby="functions-title" className="grid gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 id="functions-title" className="text-lg">{t("title")}</h2>
        {canEdit && editing !== "new" && (
          <Button variant="outline" size="lg" onClick={() => setEditing("new")}>
            <Plus aria-hidden /> {t("add")}
          </Button>
        )}
      </div>

      {error && <p role="alert" className="text-base text-destructive">{error}</p>}
      {functions.length === 0 && editing !== "new" && (
        <EmptyState compact icon={CalendarDays} body={t("empty")}>
          {canEdit && (
            <Button size="lg" onClick={() => setEditing("new")}>
              <Plus aria-hidden /> {t("add")}
            </Button>
          )}
        </EmptyState>
      )}

      <ol className={functions.length ? "panel divide-y overflow-hidden" : undefined}>
        {functions.map((fn, i) => (
          <li key={fn.id}>
            <div>
              <div className="grid gap-3 px-5 py-4">
                {editing === fn.id ? (
                  <FunctionForm
                    existing
                    languages={languages}
                    defaultValues={fn.values}
                    action={(values) => updateFunction(eventId, fn.id, values)}
                    onDone={() => (setEditing(null), toast(t("saved", { name: fn.values.name })))}
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="grid min-w-0 gap-1">
                      <p className="font-semibold">{fn.values.name}</p>
                      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5" aria-hidden />{fn.when}</span>
                        {fn.auspicious && <span className="inline-flex items-center gap-1.5"><Sparkles className="size-3.5" aria-hidden />{t("nekath", { time: fn.auspicious })}</span>}
                        {fn.values.venueName && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" aria-hidden />{fn.values.venueName}</span>}
                      </p>
                    </div>
                    {canEdit && (
                      <div className="-mr-2 flex gap-0.5">
                        <Button variant="ghost" size="icon-lg" aria-label={t("moveUp")} disabled={pending || i === 0} onClick={() => move(i, -1)}>
                          <ArrowUp aria-hidden />
                        </Button>
                        <Button variant="ghost" size="icon-lg" aria-label={t("moveDown")} disabled={pending || i === functions.length - 1} onClick={() => move(i, 1)}>
                          <ArrowDown aria-hidden />
                        </Button>
                        <Button variant="ghost" size="icon-lg" aria-label={t("edit")} onClick={() => setEditing(fn.id)}>
                          <Pencil aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-lg"
                          aria-label={t("delete")}
                          disabled={pending}
                          onClick={async () => (await ask(t("confirmDelete", { name: fn.values.name }), t("delete"), true)) && run(() => deleteFunction(eventId, fn.id), t("deleted", { name: fn.values.name }))}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      {editing === "new" && (
        <Card>
          <CardContent>
            <FunctionForm languages={languages} defaultValues={EMPTY} action={(values) => createFunction(eventId, values)} onDone={() => (setEditing(null), toast(t("added")))} />
          </CardContent>
        </Card>
      )}
    </section>
  );
}

function FunctionForm({
  defaultValues,
  action,
  onDone,
  existing,
  languages,
}: {
  languages: readonly string[];
  /** Editing a saved function: past dates stay allowed (and are flagged), since the event may be over. */
  existing?: boolean;
  defaultValues: FunctionRow["values"];
  action: (values: FunctionInput) => Promise<Result>;
  onDone: () => void;
}) {
  const t = useTranslations("functions");
  const errorText = useErrorText();
  const [formError, setFormError] = useState<string>();
  const form = useForm<FunctionInput, unknown, z.output<typeof functionSchema>>({
    resolver: zodResolver(functionSchema),
    mode: "onTouched",
    defaultValues,
  });
  const { errors, isSubmitting } = form.formState;

  async function submit() {
    setFormError(undefined);
    const res = await action(form.getValues()); // raw values; the action parses them
    if (res.ok) return onDone();
    for (const [path, key] of Object.entries(res.fieldErrors ?? {})) form.setError(path as keyof FunctionInput, { message: key });
    if (!res.fieldErrors) setFormError(errorText(res.error));
  }

  const pickerLabels = usePickerLabels();
  const values = useWatch({ control: form.control });
  const field = (name: keyof FunctionInput, type = "text") => {
    const id = `fn-${name}`;
    const err = errors[name]?.message;
    return (
      <Field id={id} label={t(name)} hint={name === "name" ? t("nameHint") : name === "nameSi" || name === "nameTa" ? t("nameOtherHint") : undefined} error={errorText(err)}>
        {type === "datetime-local" ? (
          <DateTimePicker
            {...describe(id, err)}
            value={values[name] ?? ""}
            onChange={(v) => form.setValue(name, v, { shouldValidate: true, shouldDirty: true })}
            min={existing ? undefined : today()}
            optional={name !== "startsAt"}
            labels={pickerLabels}
          />
        ) : name === "notes" || name === "venueAddress" ? (
          <Textarea {...describe(id, err)} {...form.register(name)} />
        ) : (
          <Input type={type} className="h-10" {...describe(id, err)} {...form.register(name)} />
        )}
      </Field>
    );
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(submit)} className="grid gap-4">
      {field("name")}
      {(languages.includes("si") || languages.includes("ta")) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {languages.includes("si") && field("nameSi")}
          {languages.includes("ta") && field("nameTa")}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("startsAt", "datetime-local")}
        {field("endsAt", "datetime-local")}
      </div>
      {field("auspiciousAt", "datetime-local")}
      {field("venueName")}
      {field("venueAddress")}
      {field("mapUrl", "url")}
      {field("dressCode")}
      {field("notes")}
      {formError && <p role="alert" className="text-base text-destructive">{formError}</p>}
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="lg" className="flex-1" onClick={onDone}>
          {t("cancel")}
        </Button>
        <Button type="submit" size="lg" className="flex-1" pending={isSubmitting}>
          {t("save")}
        </Button>
      </div>
    </form>
  );
}
