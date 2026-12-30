"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { describe, Field } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormResult } from "@/lib/form-data";
import { changePassword, deleteAccount, updateProfile } from "./actions";

function useErrors(state: FormResult) {
  const t = useTranslations("login.errors");
  const failed = state && !state.ok ? state : null;
  return {
    field: (name: string) => (failed?.fieldErrors?.[name] ? t(failed.fieldErrors[name]) : undefined),
    form: failed && failed.error !== "invalid" ? t(failed.error) : undefined,
  };
}

function Status({ state, saved }: { state: FormResult; saved?: string }) {
  const e = useErrors(state);
  if (e.form) return <p role="alert" className="notice notice-error">{e.form}</p>;
  return state?.ok && saved ? <p role="status" className="notice notice-success">{saved}</p> : null;
}

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const t = useTranslations("account");
  const [state, action, pending] = useActionState(updateProfile, null);
  const e = useErrors(state);
  // After an action React resets the form to its defaults, so show what was last submitted (saved or not).
  const v = state?.values ?? { name, email };
  return (
    <form action={action} noValidate className="grid gap-4" key={`${v.name}\n${v.email}`}>
      <Status state={state} saved={t("profileSaved")} />
      <Field id="name" label={t("nameLabel")} error={e.field("name")}>
        <Input {...describe("name", e.field("name"))} name="name" autoComplete="name" required defaultValue={v.name} />
      </Field>
      <Field id="email" label={t("emailLabel")} error={e.field("email")}>
        <Input {...describe("email", e.field("email"))} name="email" type="email" autoComplete="email" required defaultValue={v.email} />
      </Field>
      <Field id="profile-current" label={t("currentPassword")} hint={t("currentPasswordHint")} error={e.field("currentPassword")}>
        <Input {...describe("profile-current", e.field("currentPassword"))} name="currentPassword" type="password" autoComplete="current-password" />
      </Field>
      <Button type="submit" size="lg" className="justify-self-start" pending={pending}>
        {pending ? t("saving") : t("saveProfile")}
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const t = useTranslations("account");
  const [state, action, pending] = useActionState(changePassword, null); // redirects back here with a toast
  const e = useErrors(state);
  return (
    <form action={action} noValidate className="grid gap-4">
      <Status state={state} />
      <Field id="pw-current" label={t("currentPassword")} error={e.field("currentPassword")}>
        <Input {...describe("pw-current", e.field("currentPassword"))} name="currentPassword" type="password" autoComplete="current-password" required />
      </Field>
      <Field id="pw-new" label={t("newPassword")} error={e.field("password")}>
        <Input {...describe("pw-new", e.field("password"))} name="password" type="password" autoComplete="new-password" required minLength={8} />
      </Field>
      <Field id="pw-confirm" label={t("confirmPassword")} error={e.field("confirm")}>
        <Input {...describe("pw-confirm", e.field("confirm"))} name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" size="lg" variant="outline" className="justify-self-start" pending={pending}>
        {pending ? t("saving") : t("changePassword")}
      </Button>
    </form>
  );
}

export function DeleteAccountForm() {
  const t = useTranslations("account");
  const [state, action, pending] = useActionState(deleteAccount, null); // signs out and redirects home
  const e = useErrors(state);
  return (
    <form action={action} noValidate className="grid gap-4">
      <p className="text-base text-muted-foreground">{t("dangerBody")}</p>
      <Field id="delete-confirm" label={t("deleteConfirmLabel")} error={e.field("confirm")}>
        <Input {...describe("delete-confirm", e.field("confirm"))} name="confirm" autoComplete="off" autoCapitalize="characters" required className="max-w-48" />
      </Field>
      <Button type="submit" size="lg" variant="destructive" className="justify-self-start" pending={pending}>
        {pending ? t("deleting") : t("deleteButton")}
      </Button>
    </form>
  );
}
