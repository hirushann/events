"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { describe, Field } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { register, requestPasswordReset, resetPasswordWithToken, signInWithPassword, type AuthFormResult } from "./actions";

function useErrors(state: AuthFormResult) {
  const t = useTranslations("login.errors");
  const failed = state && !state.ok ? state : null;
  return {
    field: (name: string) => (failed?.fieldErrors?.[name] ? t(failed.fieldErrors[name]) : undefined),
    // One message at the top for errors that aren't about a single field.
    form: failed && failed.error !== "invalid" ? t(failed.error) : undefined,
    value: (name: string) => failed?.values?.[name] ?? "",
  };
}

function FormError({ text }: { text?: string }) {
  return text ? (
    <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-base text-destructive">
      {text}
    </p>
  ) : null;
}

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const t = useTranslations("login");
  const [state, action, pending] = useActionState(signInWithPassword, null);
  const e = useErrors(state);
  return (
    <form action={action} noValidate className="grid gap-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
      <FormError text={e.form} />
      <Field id="email" label={t("emailLabel")} error={e.field("email")}>
        <Input {...describe("email", e.field("email"))} name="email" type="email" autoComplete="email" required defaultValue={e.value("email")} key={e.value("email")} className="h-10" />
      </Field>
      <Field id="password" label={t("passwordLabel")} error={e.field("password")}>
        <Input {...describe("password", e.field("password"))} name="password" type="password" autoComplete="current-password" required className="h-10" />
      </Field>
      <Link href="/forgot-password" className="-mt-2 justify-self-end text-base underline underline-offset-4">
        {t("forgot")}
      </Link>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("signingIn") : t("signIn")}
      </Button>
    </form>
  );
}

export function RegisterForm({ callbackUrl, plan, source }: { callbackUrl?: string; plan?: string; source?: string }) {
  const t = useTranslations("login");
  const [state, action, pending] = useActionState(register, null);
  const e = useErrors(state);
  return (
    <form action={action} noValidate className="grid gap-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
      <input type="hidden" name="plan" value={plan ?? ""} />
      <input type="hidden" name="ref" value={source ?? ""} />
      <FormError text={e.form} />
      <Field id="name" label={t("nameLabel")} error={e.field("name")}>
        <Input {...describe("name", e.field("name"))} name="name" autoComplete="name" required defaultValue={e.value("name")} key={`n${e.value("name")}`} className="h-10" />
      </Field>
      <Field id="email" label={t("emailLabel")} error={e.field("email")}>
        <Input {...describe("email", e.field("email"))} name="email" type="email" autoComplete="email" required defaultValue={e.value("email")} key={`e${e.value("email")}`} className="h-10" />
      </Field>
      <Field id="password" label={t("passwordLabel")} hint={t("passwordHint")} error={e.field("password")}>
        <Input {...describe("password", e.field("password"))} name="password" type="password" autoComplete="new-password" required minLength={8} className="h-10" />
      </Field>
      <Field id="confirm" label={t("confirmLabel")} error={e.field("confirm")}>
        <Input {...describe("confirm", e.field("confirm"))} name="confirm" type="password" autoComplete="new-password" required className="h-10" />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("creating") : t("createAccount")}
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const t = useTranslations("login");
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  const e = useErrors(state);
  if (state?.ok) return <p role="status">{t("resetSent")}</p>;
  return (
    <form action={action} noValidate className="grid gap-4">
      <FormError text={e.form} />
      <Field id="email" label={t("emailLabel")} error={e.field("email")}>
        <Input {...describe("email", e.field("email"))} name="email" type="email" autoComplete="email" required defaultValue={e.value("email")} key={e.value("email")} className="h-10" />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("sending") : t("sendReset")}
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const t = useTranslations("login");
  const [state, action, pending] = useActionState(resetPasswordWithToken, null); // redirects to /login?reset=1
  const e = useErrors(state);
  return (
    <form action={action} noValidate className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <FormError text={e.form} />
      <Field id="password" label={t("newPasswordLabel")} hint={t("passwordHint")} error={e.field("password")}>
        <Input {...describe("password", e.field("password"))} name="password" type="password" autoComplete="new-password" required minLength={8} className="h-10" />
      </Field>
      <Field id="confirm" label={t("confirmLabel")} error={e.field("confirm")}>
        <Input {...describe("confirm", e.field("confirm"))} name="confirm" type="password" autoComplete="new-password" required className="h-10" />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("saving") : t("savePassword")}
      </Button>
    </form>
  );
}
