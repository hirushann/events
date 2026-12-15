"use client";

import { EmptyState } from "@/components/empty-state";
import { toast } from "@/components/toast";
import { ask } from "@/components/confirm";
import { ArrowDown, ArrowUp, MessageCircleQuestion, Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Checkbox, describe, Field, Select, Textarea, useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { QUESTION_TYPES, questionSchema, type QuestionType } from "@/lib/rsvp";
import { invalid, type Result } from "@/lib/result";
import { deleteQuestion, reorderQuestions, saveQuestion, setOpenRsvp } from "./actions";

type Question = { id: string; label: string; type: QuestionType; options: string[]; required: boolean; functionId: string };
const EMPTY: Omit<Question, "id"> = { label: "", type: "TEXT", options: [], required: false, functionId: "" };

export function QuestionsEditor({
  eventId,
  canEdit,
  openRsvp,
  functions,
  questions,
}: {
  eventId: string;
  canEdit: boolean;
  openRsvp: boolean;
  functions: { id: string; name: string }[];
  questions: Question[];
}) {
  const t = useTranslations("rsvpSettings");
  const errorText = useErrorText();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const fnName = (id: string) => functions.find((f) => f.id === id)?.name ?? t("wholeEvent");

  /** `done`: what to say in a toast when it worked. */
  const run = (action: () => Promise<Result>, done?: string) =>
    startTransition(async () => {
      setError(undefined);
      const res = await action();
      if (!res.ok) setError(errorText(res.error));
      else if (done) toast(done);
    });
  const move = (i: number, by: -1 | 1) => {
    const ids = questions.map((q) => q.id);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
    run(() => reorderQuestions(eventId, ids));
  };

  return (
    <div className="grid gap-5">
      <section className="grid gap-2 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-semibold">{t("openTitle")}</h2>
        <label className="flex items-start gap-3 text-base">
          <Checkbox
            className="mt-0.5"
            checked={openRsvp}
            disabled={!canEdit || pending}
            onChange={(e) => run(() => setOpenRsvp(eventId, e.target.checked), t("saved"))}
          />
          <span className="grid gap-1">
            <span className="font-medium">{t("openLabel")}</span>
            <span className="text-muted-foreground">{t("openHint")}</span>
          </span>
        </label>
      </section>

      <section aria-labelledby="questions-title" className="grid gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="questions-title" className="text-lg font-semibold">{t("questions")}</h2>
          {canEdit && editing !== "new" && (
            <Button variant="outline" size="lg" onClick={() => setEditing("new")}>
              <Plus aria-hidden /> {t("add")}
            </Button>
          )}
        </div>
        <p className="text-base text-muted-foreground">{t("questionsHint")}</p>
        {error && <p role="alert" className="text-base text-destructive">{error}</p>}
        {questions.length === 0 && editing !== "new" && (
          <EmptyState compact icon={MessageCircleQuestion} body={t("empty")}>
            {canEdit && (
              <Button size="lg" onClick={() => setEditing("new")}>
                <Plus aria-hidden /> {t("add")}
              </Button>
            )}
          </EmptyState>
        )}

        <ol className="grid gap-3">
          {questions.map((q, i) =>
            editing === q.id ? (
              <li key={q.id}>
                <QuestionForm eventId={eventId} question={q} functions={functions} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={q.id}>
                <Card>
                  <CardContent className="flex flex-wrap items-start justify-between gap-3">
                    <div className="grid gap-1">
                      <p className="font-medium">
                        {q.label} {q.required && <span className="text-destructive" aria-label={t("required")} title={t("required")}>*</span>}
                      </p>
                      <p className="text-base text-muted-foreground">
                        {t(`types.${q.type}`)} · {fnName(q.functionId)}
                        {q.options.length > 0 && ` · ${q.options.join(", ")}`}
                      </p>
                    </div>
                    {canEdit && (
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon-lg" disabled={i === 0 || pending} aria-label={`${t("moveUp")}: ${q.label}`} onClick={() => move(i, -1)}>
                          <ArrowUp aria-hidden />
                        </Button>
                        <Button variant="ghost" size="icon-lg" disabled={i === questions.length - 1 || pending} aria-label={`${t("moveDown")}: ${q.label}`} onClick={() => move(i, 1)}>
                          <ArrowDown aria-hidden />
                        </Button>
                        <Button variant="ghost" size="icon-lg" aria-label={`${t("edit")}: ${q.label}`} onClick={() => setEditing(q.id)}>
                          <Pencil aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-lg"
                          disabled={pending}
                          aria-label={`${t("delete")}: ${q.label}`}
                          onClick={async () => (await ask(t("confirmDelete", { label: q.label }), t("delete"), true)) && run(() => deleteQuestion(eventId, q.id), t("deleted"))}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </li>
            ),
          )}
        </ol>
        {editing === "new" && <QuestionForm eventId={eventId} question={null} functions={functions} onDone={() => setEditing(null)} />}
      </section>
    </div>
  );
}

function QuestionForm({
  eventId,
  question,
  functions,
  onDone,
}: {
  eventId: string;
  question: Question | null;
  functions: { id: string; name: string }[];
  onDone: () => void;
}) {
  const t = useTranslations("rsvpSettings");
  const errorText = useErrorText();
  const start = question ?? { ...EMPTY };
  const [label, setLabel] = useState(start.label);
  const [type, setType] = useState<QuestionType>(start.type);
  const [options, setOptions] = useState(start.options.join("\n"));
  const [required, setRequired] = useState(start.required);
  const [functionId, setFunctionId] = useState(start.functionId);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const choice = type.endsWith("CHOICE");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = { label, type, options: options.split("\n").map((o) => o.trim()).filter(Boolean), required, functionId };
    const parsed = questionSchema.safeParse(input);
    if (!parsed.success) {
      const res = invalid(parsed.error);
      return setErrors(res.ok ? {} : (res.fieldErrors ?? {}));
    }
    startTransition(async () => {
      const res = await saveQuestion(eventId, question?.id ?? null, input);
      if (res.ok) return (toast(t("saved")), onDone());
      setErrors({ ...res.fieldErrors, form: res.error });
    });
  };
  const err = (f: string) => errorText(errors[f]);

  return (
    <Card>
      <CardContent>
        <form onSubmit={submit} noValidate className="grid gap-4">
          <Field id="q-label" label={t("label")} hint={t("labelHint")} error={err("label")}>
            <Input {...describe("q-label", err("label"))} value={label} onChange={(e) => (setLabel(e.target.value), errors.label && setErrors((x) => ({ ...x, label: "" })))} onBlur={() => !label.trim() && setErrors((x) => ({ ...x, label: "required" }))} className="h-10" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="q-type" label={t("type")}>
              <Select id="q-type" value={type} onChange={(e) => setType(e.target.value as QuestionType)}>
                {QUESTION_TYPES.map((qt) => <option key={qt} value={qt}>{t(`types.${qt}`)}</option>)}
              </Select>
            </Field>
            <Field id="q-fn" label={t("askedFor")} error={err("functionId")}>
              <Select {...describe("q-fn", err("functionId"))} value={functionId} onChange={(e) => setFunctionId(e.target.value)}>
                <option value="">{t("wholeEvent")}</option>
                {functions.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </Select>
            </Field>
          </div>
          {choice && (
            <Field id="q-options" label={t("options")} hint={t("optionsHint")} error={err("options")}>
              <Textarea {...describe("q-options", err("options"))} rows={4} value={options} onChange={(e) => setOptions(e.target.value)} />
            </Field>
          )}
          <label className="flex items-center gap-2 text-base">
            <Checkbox checked={required} onChange={(e) => setRequired(e.target.checked)} />
            {t("requiredLabel")}
          </label>
          {errors.form && <p role="alert" className="text-base text-destructive">{errorText(errors.form)}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="lg" pending={pending}>{t("save")}</Button>
            <Button type="button" variant="ghost" size="lg" onClick={onDone}>{t("cancel")}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
