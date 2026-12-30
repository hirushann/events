"use client";

import { ask } from "@/components/confirm";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { describe, Field, Select, useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/toast";
import type { Result } from "@/lib/result";
import { decideTopUp, saveSms, saveWhatsApp, testSms, testWhatsApp } from "./actions";

type Values = Record<string, string>;
const get = (o: unknown, path: string) => path.split(".").reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as Record<string, unknown>)[k] : undefined), o);

/** Text fields for config (prefilled) and secrets (always empty; "stored" hint when one is saved). */
function useForm(initial: Values) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [pending, start] = useTransition();
  return { values, set: (k: string, v: string) => setValues((s) => ({ ...s, [k]: v })), errors, setErrors, notice, setNotice, pending, start };
}

function TextField({ name, label, form, type = "text", hint }: { name: string; label: string; form: ReturnType<typeof useForm>; type?: string; hint?: string }) {
  const errorText = useErrorText();
  const id = `f-${name}`;
  const err = errorText(form.errors[name]);
  return (
    <Field id={id} label={label} hint={hint} error={err}>
      <Input {...describe(id, err)} type={type} autoComplete="off" value={form.values[name] ?? ""} onChange={(e) => form.set(name, e.target.value)} />
    </Field>
  );
}

function useSubmit(form: ReturnType<typeof useForm>) {
  const t = useTranslations("admin");
  const errorText = useErrorText();
  return (action: () => Promise<Result<unknown>>, done: string) =>
    form.start(async () => {
      const res = await action();
      if (res.ok) {
        form.setErrors({});
        form.setNotice(undefined);
        toast(done);
      } else {
        // Field errors from Zod come back as config.x / secrets.x paths; map them to the field names.
        form.setErrors(Object.fromEntries(Object.entries(res.fieldErrors ?? {}).map(([k, v]) => [k.split(".").slice(-1)[0], v])));
        form.setNotice({ text: `${errorText(res.error)}${res.fieldErrors?.detail ? ` (${res.fieldErrors.detail})` : ""}` || t("failed"), error: true });
      }
    });
}

function Notice({ notice }: { notice?: { text: string; error?: boolean } }) {
  return notice ? <p role={notice.error ? "alert" : "status"} className={notice.error ? "notice notice-error" : "notice notice-success"}>{notice.text}</p> : null;
}

const WA_FIELDS = ["phoneNumberId", "wabaId", "graphVersion", "templates.invite", "templates.reminder", "templates.dayBefore", "languages.en", "languages.si", "languages.ta"];
const WA_DEFAULTS: Values = { graphVersion: "v21.0", "templates.invite": "event_invitation", "templates.reminder": "rsvp_reminder", "templates.dayBefore": "event_day_before", "languages.en": "en", "languages.si": "si", "languages.ta": "ta" };

export function WhatsAppForm({ config, storedSecrets }: { config: unknown; storedSecrets: string[] }) {
  const t = useTranslations("admin");
  const form = useForm(Object.fromEntries(WA_FIELDS.map((k) => [k, String(get(config, k) ?? WA_DEFAULTS[k] ?? "")])));
  const submit = useSubmit(form);
  const [connection, setConnection] = useState<{ text: string; error?: boolean }>();
  const v = form.values;
  const secretHint = (k: string) => (storedSecrets.includes(k) ? t("secretStored") : undefined);

  return (
    <form
      className="grid gap-6"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(
          () =>
            saveWhatsApp({
              config: {
                phoneNumberId: v.phoneNumberId,
                wabaId: v.wabaId,
                graphVersion: v.graphVersion,
                templates: { invite: v["templates.invite"], reminder: v["templates.reminder"], dayBefore: v["templates.dayBefore"] },
                languages: { en: v["languages.en"], si: v["languages.si"], ta: v["languages.ta"] },
              },
              secrets: { accessToken: v.accessToken ?? "", appSecret: v.appSecret ?? "" },
            }),
          t("saved"),
        );
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField name="phoneNumberId" label={t("phoneNumberId")} form={form} />
        <TextField name="wabaId" label={t("wabaId")} form={form} />
        <TextField name="graphVersion" label={t("graphVersion")} form={form} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="accessToken" label={t("accessToken")} type="password" form={form} hint={secretHint("accessToken") ?? t("accessTokenHint")} />
        <TextField name="appSecret" label={t("appSecret")} type="password" form={form} hint={secretHint("appSecret")} />
      </div>
      <div role="group" aria-labelledby="wa-templates" className="grid gap-4 border-t pt-5 sm:grid-cols-3">
        <h3 id="wa-templates" className="font-sans text-base font-semibold tracking-normal sm:col-span-3">{t("templates")}</h3>
        <TextField name="templates.invite" label={t("templateInvite")} form={form} />
        <TextField name="templates.reminder" label={t("templateReminder")} form={form} />
        <TextField name="templates.dayBefore" label={t("templateDayBefore")} form={form} />
      </div>
      <div role="group" aria-labelledby="wa-languages" className="grid gap-4 border-t pt-5 sm:grid-cols-3">
        <h3 id="wa-languages" className="font-sans text-base font-semibold tracking-normal sm:col-span-3">{t("languageCodes")}</h3>
        <TextField name="languages.en" label="English" form={form} />
        <TextField name="languages.si" label="සිංහල" form={form} />
        <TextField name="languages.ta" label="தமிழ்" form={form} />
      </div>
      <Notice notice={form.notice} />
      {connection && <Notice notice={connection} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={form.pending}>{t("save")}</Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={form.pending}
          onClick={() =>
            form.start(async () => {
              const res = await testWhatsApp();
              setConnection(res.ok ? { text: t("connected", res.data) } : { text: t("notConnected", { detail: res.fieldErrors?.detail ?? res.error }), error: true });
            })
          }
        >
          {t("test")}
        </Button>
      </div>
    </form>
  );
}

export function SmsForm({ config, storedSecrets }: { config: unknown; storedSecrets: string[] }) {
  const t = useTranslations("admin");
  const form = useForm({ provider: String(get(config, "provider") ?? "notifylk"), senderId: String(get(config, "senderId") ?? ""), userId: String(get(config, "userId") ?? ""), testPhone: "" });
  const submit = useSubmit(form);
  const v = form.values;
  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(() => saveSms({ config: { provider: v.provider, senderId: v.senderId, userId: v.userId }, secrets: { apiKey: v.apiKey ?? "" } }), t("saved"));
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="f-provider" label={t("provider")}>
          <Select id="f-provider" value={v.provider} onChange={(e) => form.set("provider", e.target.value)}>
            <option value="notifylk">Notify.lk</option>
            <option value="log">{t("logProvider")}</option>
          </Select>
        </Field>
        <TextField name="senderId" label={t("senderId")} form={form} hint={t("senderIdHint")} />
        <TextField name="userId" label={t("userId")} form={form} />
        <TextField name="apiKey" label={t("apiKey")} type="password" form={form} hint={storedSecrets.includes("apiKey") ? t("secretStored") : undefined} />
      </div>
      <Notice notice={form.notice} />
      <Button type="submit" size="lg" className="justify-self-start" disabled={form.pending}>{t("save")}</Button>
      <div className="flex flex-wrap items-end gap-2 border-t pt-5">
        <div className="w-full sm:w-56"><TextField name="testPhone" label={t("testPhone")} type="tel" form={form} /></div>
        <Button type="button" variant="outline" size="lg" disabled={form.pending || !v.testPhone} onClick={() => submit(() => testSms(v.testPhone), t("testSent"))}>
          {t("sendTest")}
        </Button>
      </div>
    </form>
  );
}

export function TopUpButtons({ id }: { id: string }) {
  const t = useTranslations("admin");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const run = (approve: boolean) =>
    start(async () => {
      const res = await decideTopUp(id, approve);
      if (!res.ok) setError(errorText(res.error));
    });
  return (
    <div className="flex items-center gap-2">
      <Button size="lg" disabled={pending} onClick={async () => (await ask(t("confirmApprove"), t("approve"))) && run(true)}>{t("approve")}</Button>
      <Button variant="ghost" size="lg" disabled={pending} onClick={() => run(false)}>{t("reject")}</Button>
      {error && <span role="alert" className="text-sm font-medium text-destructive">{error}</span>}
    </div>
  );
}
