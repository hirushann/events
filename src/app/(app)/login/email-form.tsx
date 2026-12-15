"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInWithEmail } from "./actions";

/** Magic-link sign-in; shown only when AUTH_EMAIL_LINK_ENABLED is on. */
export function EmailForm({ callbackUrl }: { callbackUrl?: string }) {
  const t = useTranslations("login");
  const [state, action, pending] = useActionState(signInWithEmail, null);
  const error = state && !state.ok ? t(`errors.${state.error}`) : null;

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
      <Label htmlFor="link-email">{t("emailLabel")}</Label>
      <Input
        id="link-email"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder={t("emailPlaceholder")}
        aria-invalid={!!error}
        aria-describedby={error ? "link-email-error" : undefined}
      />
      {error && (
        <p id="link-email-error" role="alert" className="text-base text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" variant="outline" disabled={pending}>
        {t("sendLink")}
      </Button>
    </form>
  );
}
