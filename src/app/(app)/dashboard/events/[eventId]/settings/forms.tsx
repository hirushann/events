"use client";

import type { ReactNode } from "react";
import { ask } from "@/components/confirm";
import { DateTimePicker, usePickerLabels } from "@/components/date-time-picker";
import { MessageCircle, UserPlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { CopyButton } from "@/components/copy-button";
import { Checkbox, describe, Field, Select, useErrorText } from "@/components/form";
import { toast } from "@/components/toast";
import { CEREMONIES } from "@/lib/events";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Result } from "@/lib/result";
import { SlugStatusText, useSlugStatus } from "../../use-slug-status";

type Action = (input: Record<string, string>) => Promise<Result>;
type Values = { title: string; slug: string; ceremony: string; rsvpDeadline: string; dailySummary: boolean };
type FieldKey = "title" | "slug" | "ceremony" | "password" | "rsvpDeadline" | "dailySummary";

const section = "panel panel-split";

/**
 * Every event setting in one form with one Save. Only what changed is sent, each through its own Server Action,
 * so a problem with one field (a taken link, say) is shown on that field and the rest still save.
 */
export function EventSettingsForm({
  initial,
  hasPassword,
  showCeremony,
  actions,
}: {
  initial: Values;
  hasPassword: boolean;
  showCeremony: boolean;
  actions: { title: Action; slug: Action; ceremony: Action; password: Action; rsvpDeadline: Action; dailySummary: (on: boolean) => Promise<Result> };
}) {
  const t = useTranslations("eventSettings");
  const tw = useTranslations("wizard");
  const pickerLabels = usePickerLabels();
  const errorText = useErrorText();
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState(initial);
  const [password, setPassword] = useState("");
  const [removePassword, setRemovePassword] = useState(false);
  const [protectedNow, setProtectedNow] = useState(hasPassword);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [pending, startTransition] = useTransition();
  const slugStatus = useSlugStatus(values.slug, saved.slug);
  const set = (patch: Partial<Values>) => setValues((v) => ({ ...v, ...patch }));

  const changed = (Object.keys(saved) as (keyof Values)[]).filter((k) => values[k] !== saved[k]);
  const dirty = changed.length > 0 || password !== "" || removePassword;

  function submit(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const failed: Partial<Record<FieldKey, string>> = {};
      const done: Partial<Values> = {};
      const run = async (key: FieldKey, call: () => Promise<Result>) => {
        const res = await call();
        if (!res.ok) failed[key] = errorText(res.fieldErrors?.[key] ?? res.error);
        return res.ok;
      };
      for (const key of changed) {
        const okay =
          key === "dailySummary" ? await run(key, () => actions.dailySummary(values.dailySummary)) : await run(key, () => actions[key]({ [key]: values[key] }));
        if (okay) Object.assign(done, { [key]: values[key] });
      }
      if (removePassword || password) {
        if (await run("password", () => actions.password({ password: removePassword ? "" : password }))) {
          setProtectedNow(!removePassword);
          setPassword("");
          setRemovePassword(false);
        }
      }
      setSaved((s) => ({ ...s, ...done }));
      setErrors(failed);
      if (!Object.keys(failed).length) toast(t("saved"));
    });
  }

  const group = (key: "general" | "access" | "notifications", children: React.ReactNode) => (
    <section className={section} aria-labelledby={`settings-${key}`}>
      <div className="grid content-start gap-1">
        <h2 id={`settings-${key}`} className="text-lg">{t(`sections.${key}`)}</h2>
        <p className="text-base text-muted-foreground">{t(`sections.${key}Hint`)}</p>
      </div>
      <div className="grid max-w-lg gap-6">{children}</div>
    </section>
  );

  return (
    <form noValidate onSubmit={submit} className="grid gap-5">
      {group(
        "general",
        <>
          <Field id="setting-title" label={t("title")} error={errors.title}>
            <Input className="h-10" autoComplete="off" value={values.title} onChange={(e) => (set({ title: e.target.value }), errors.title && setErrors((x) => ({ ...x, title: undefined })))} onBlur={() => !values.title.trim() && setErrors((x) => ({ ...x, title: errorText("required") }))} {...describe("setting-title", errors.title)} />
          </Field>
          <div className="grid gap-1">
            <Field id="setting-slug" label={t("slug")} error={errors.slug}>
              <div className="flex gap-2">
                <span className="self-center text-base text-muted-foreground">/e/</span>
                <Input className="h-10" autoComplete="off" value={values.slug} onChange={(e) => set({ slug: e.target.value })} {...describe("setting-slug", errors.slug)} />
              </div>
            </Field>
            {values.slug !== saved.slug && <SlugStatusText status={slugStatus} />}
          </div>
          {showCeremony && (
            <Field id="setting-ceremony" label={tw("ceremony")} hint={t("ceremonyHint")} error={errors.ceremony}>
              <Select {...describe("setting-ceremony", errors.ceremony)} value={values.ceremony} onChange={(e) => set({ ceremony: e.target.value })}>
                <option value="">{t("ceremonyUnset")}</option>
                {CEREMONIES.map((c) => (
                  <option key={c} value={c}>
                    {tw(`ceremonies.${c}.label`)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </>,
      )}
      {group(
        "access",
        <>
          <Field id="setting-password" label={t(protectedNow ? "passwordNew" : "password")} hint={`${t(protectedNow ? "passwordOn" : "passwordOff")} ${t(protectedNow ? "passwordKeepHint" : "passwordSetHint")}`} error={errors.password}>
            <Input
              type="password"
              className="h-10"
              autoComplete="new-password"
              value={password}
              disabled={removePassword}
              onChange={(e) => setPassword(e.target.value)}
              {...describe("setting-password", errors.password)}
            />
          </Field>
          {protectedNow && (
            <label className="-mt-3 flex items-center gap-2 text-base">
              <Checkbox checked={removePassword} onChange={(e) => setRemovePassword(e.target.checked)} />
              {t("passwordRemove")}
            </label>
          )}
          <Field id="setting-rsvpDeadline" label={t("deadline")} hint={t("deadlineHint")} error={errors.rsvpDeadline}>
            <DateTimePicker dateOnly optional labels={pickerLabels} value={values.rsvpDeadline} onChange={(v) => set({ rsvpDeadline: v })} {...describe("setting-rsvpDeadline", errors.rsvpDeadline)} />
          </Field>
        </>,
      )}
      {group(
        "notifications",
        <div className="grid gap-1">
          <label className="flex items-start gap-3 text-base">
            <Checkbox className="mt-0.5" checked={values.dailySummary} onChange={(e) => set({ dailySummary: e.target.checked })} />
            <span className="grid gap-1">
              <span className="font-medium">{t("dailySummary")}</span>
              <span className="text-muted-foreground">{t("dailySummaryHint")}</span>
            </span>
          </label>
          {errors.dailySummary && <p role="alert" className="text-base text-destructive">{errors.dailySummary}</p>}
        </div>,
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" pending={pending} disabled={!dirty}>
          {pending ? t("saving") : t("saveAll")}
        </Button>
        {dirty && !pending && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={() => {
              setValues(saved);
              setPassword("");
              setRemovePassword(false);
              setErrors({});
            }}
          >
            {t("discard")}
          </Button>
        )}
        <p aria-live="polite" className="text-base text-muted-foreground">{dirty ? t("unsaved") : ""}</p>
      </div>
    </form>
  );
}

export type Member = { id: string; name: string; email: string; role: "OWNER" | "COHOST" | "HELPER"; you: boolean };

/** Who can manage this event, and (owner only) a link to bring in a co-host. */
export function PeoplePanel({
  members,
  canManage,
  invite,
  remove,
  inviteLock,
}: {
  members: Member[];
  canManage: boolean;
  invite: () => Promise<Result<{ link: string; text: string; days: number }>>;
  remove: (memberId: string) => Promise<Result>;
  /** Shown instead of the invite button when the event's plan has no co-hosts. */
  inviteLock?: ReactNode;
}) {
  const t = useTranslations("eventSettings.people");
  const errorText = useErrorText();
  const [link, setLink] = useState<{ link: string; text: string; days: number }>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <section className={section} aria-labelledby="settings-people">
      <div className="grid content-start gap-1">
        <h2 id="settings-people" className="text-lg">{t("title")}</h2>
        <p className="text-base text-muted-foreground">{t("hint")}</p>
      </div>
      <div className="grid max-w-lg gap-4">
        <ul className="divide-y rounded-xl border">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
              <span className="grid min-w-0 flex-1">
                <span className="truncate font-medium">
                  {m.name || m.email}
                  {m.you && <span className="font-normal text-muted-foreground"> · {t("you")}</span>}
                </span>
                {m.name && <span className="truncate text-sm text-muted-foreground">{m.email}</span>}
              </span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-sm font-medium">{t(`roles.${m.role}`)}</span>
              {canManage && m.role !== "OWNER" && (
                <Button
                  variant="ghost"
                  size="icon-lg"
                  aria-label={t("remove", { name: m.name || m.email })}
                  disabled={pending}
                  onClick={async () =>
                    (await ask(t("confirmRemove", { name: m.name || m.email }), t("removeYes"), true)) &&
                    startTransition(async () => {
                      const res = await remove(m.id);
                      setError(res.ok ? undefined : errorText(res.error));
                    })
                  }
                >
                  <X aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
        {canManage && inviteLock ? (
          inviteLock
        ) : canManage ? (
          <>
            <Button
              variant="outline"
              size="lg"
              className="justify-self-start"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await invite();
                  if (res.ok) setLink(res.data);
                  setError(res.ok ? undefined : errorText(res.error));
                })
              }
            >
              <UserPlus aria-hidden /> {t("invite")}
            </Button>
            {link && (
              <div className="grid gap-2 rounded-xl border bg-muted/40 p-3">
                <p className="text-base">{t("inviteHint", { days: link.days })}</p>
                <p className="rounded-lg border bg-card px-3 py-2 text-base font-medium break-all">{link.link}</p>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={link.link} label={t("invite")} copy={t("copy")} copied={t("copied")} />
                  <a href={`https://wa.me/?text=${encodeURIComponent(link.text)}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}>
                    <MessageCircle aria-hidden /> {t("sendWhatsapp")}
                  </a>
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-base text-muted-foreground">{t("ownerOnly")}</p>
        )}
        {error && <p role="alert" className="text-base text-destructive">{error}</p>}
      </div>
    </section>
  );
}

export function DeleteEventButton({ action, title }: { action: () => Promise<Result>; title: string }) {
  const t = useTranslations("eventSettings");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <section aria-labelledby="danger-title" className={`${section} border-destructive/30`}>
      <h2 id="danger-title" className="text-lg">{t("dangerZone")}</h2>
      <div className="grid max-w-lg gap-4">
      <p className="text-base text-muted-foreground">{t("deleteHint")}</p>
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      <Button
        variant="destructive"
        size="lg"
        className="justify-self-start"
        pending={pending}
        onClick={async () =>
          (await ask(t("confirmDelete", { title }), t("delete"), true)) &&
          startTransition(async () => {
            const res = await action(); // redirects on success
            if (!res.ok) setError(errorText(res.error));
          })
        }
      >
        {t("delete")}
      </Button>
      </div>
    </section>
  );
}
