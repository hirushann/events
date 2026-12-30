"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Checkbox, describe, Field, Select, useBlurCheck, useErrorText } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { householdSchema, SIDES } from "@/lib/guests";
import { invalid } from "@/lib/result";
import { toast } from "@/components/toast";
import { PlanLink } from "../plan-link";
import { saveHousehold } from "./actions";
import type { HouseholdRow } from "./guest-list";

type Member = { id?: string; name: string; key: number };
let nextKey = 0;

/** Add/edit form shown in the drawer. New households start with every function ticked. */
export function HouseholdForm({
  eventId,
  household,
  functions,
  onDone,
}: {
  eventId: string;
  household: HouseholdRow | null;
  functions: { id: string; name: string }[];
  onDone: () => void;
}) {
  const t = useTranslations("guests");
  const errorText = useErrorText();
  const [name, setName] = useState(household?.name ?? "");
  const [phone, setPhone] = useState(household?.phone ?? "");
  const [email, setEmail] = useState(household?.email ?? "");
  const [members, setMembers] = useState<Member[]>(
    household?.members.map((m) => ({ ...m, key: nextKey++ })) ?? [{ name: "", key: nextKey++ }],
  );
  const [seatCap, setSeatCap] = useState(String(household?.seatCap ?? 1));
  const [plusOne, setPlusOne] = useState(household?.plusOne ?? false);
  const [side, setSide] = useState(household?.side ?? "");
  const [tags, setTags] = useState(household?.tags.join(", ") ?? "");
  const [functionIds, setFunctionIds] = useState(household?.functionIds ?? functions.map((f) => f.id));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const setMember = (key: number, patch: Partial<Member>) => setMembers((ms) => ms.map((m) => (m.key === key ? { ...m, ...patch } : m)));
  const addMember = () => {
    setMembers((ms) => [...ms, { name: "", key: nextKey++ }]);
    // Keep the seat count in step when it was matching the members.
    if (Number(seatCap) === members.length) setSeatCap(String(members.length + 1));
  };

  const read = () => ({
    name,
    phone,
    email,
    // Empty new rows are ignored; with none left, the household name becomes its one member.
    members: members.filter((m) => m.id || m.name.trim()).map(({ id, name }) => ({ id, name })),
    seatCap,
    plusOne,
    side,
    tags: tags.split(",").map((s) => s.trim()).filter(Boolean),
    functionIds,
  });
  const { check, edited } = useBlurCheck(householdSchema, read, setErrors);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = read();
    const parsed = householdSchema.safeParse(input);
    if (!parsed.success) {
      const res = invalid(parsed.error);
      setErrors(res.ok ? {} : (res.fieldErrors ?? {}));
      return;
    }
    startTransition(async () => {
      const res = await saveHousehold(eventId, household?.id ?? null, input).catch(() => ({ ok: false as const, error: "network", fieldErrors: undefined }));
      if (res.ok) {
        toast(t(household ? "householdSaved" : "householdAdded", { name: name.trim() }));
        return onDone();
      }
      setErrors(res.fieldErrors ?? {});
      setFormError(errorText(res.error));
    });
  };

  const err = (field: string) => errorText(errors[field]);

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <Field id="h-name" label={t("fields.name")} error={err("name")}>
        <Input {...describe("h-name", err("name"))} onBlur={check("name")} value={name} onChange={(e) => (setName(e.target.value), edited("name"))} placeholder={t("drawer.namePlaceholder")} className="h-10" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="h-phone" label={t("fields.phone")} error={err("phone")}>
          <Input {...describe("h-phone", err("phone"))} onBlur={check("phone")} type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => (setPhone(e.target.value), edited("phone"))} className="h-10" />
        </Field>
        <Field id="h-email" label={t("fields.email")} error={err("email")}>
          <Input {...describe("h-email", err("email"))} onBlur={check("email")} type="email" autoComplete="off" value={email} onChange={(e) => (setEmail(e.target.value), edited("email"))} className="h-10" />
        </Field>
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-base font-medium">{t("fields.members")}</legend>
        {members.map((m, i) => (
          <div key={m.key} className="flex gap-2">
            <Input
              aria-label={`${t("fields.members")} ${i + 1}`}
              aria-invalid={!!errors[`members.${i}.name`] || undefined}
              value={m.name}
              onChange={(e) => setMember(m.key, { name: e.target.value })}
              placeholder={t("drawer.memberPlaceholder")}
              className="h-10"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-10"
              disabled={members.length === 1}
              aria-label={t("drawer.removeMember", { name: m.name || i + 1 })}
              onClick={() => setMembers((ms) => ms.filter((x) => x.key !== m.key))}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        ))}
        {(err("members") || Object.keys(errors).some((k) => k.startsWith("members."))) && (
          <p role="alert" className="text-base text-destructive">{err("members") ?? errorText("required")}</p>
        )}
        <Button type="button" variant="outline" size="lg" className="justify-self-start" onClick={addMember}>
          <Plus aria-hidden /> {t("drawer.addMember")}
        </Button>
      </fieldset>

      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Field id="h-seats" label={t("fields.seatCap")} hint={t("drawer.seatCapHint")} error={err("seatCap")}>
          <Input {...describe("h-seats", err("seatCap"))} type="number" inputMode="numeric" min={1} max={50} value={seatCap} onChange={(e) => setSeatCap(e.target.value)} className="h-10" />
        </Field>
        <Field id="h-side" label={t("fields.side")} error={err("side")}>
          <Select {...describe("h-side", err("side"))} value={side} onChange={(e) => setSide(e.target.value)}>
            <option value="">{t("noSide")}</option>
            {SIDES.map((s) => (
              <option key={s} value={s}>{t(`sides.${s}`)}</option>
            ))}
          </Select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-base">
        <Checkbox checked={plusOne} onChange={(e) => setPlusOne(e.target.checked)} />
        {t("fields.plusOne")}
      </label>

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-base font-medium">{t("fields.functions")}</legend>
        {functions.map((f) => (
          <label key={f.id} className="flex items-center gap-2 text-base">
            <Checkbox
              checked={functionIds.includes(f.id)}
              onChange={(e) => setFunctionIds((ids) => (e.target.checked ? [...ids, f.id] : ids.filter((x) => x !== f.id)))}
            />
            {f.name}
          </label>
        ))}
      </fieldset>

      <Field id="h-tags" label={t("fields.tags")} hint={t("drawer.tagsHint")} error={err("tags")}>
        <Input {...describe("h-tags", err("tags"))} value={tags} onChange={(e) => setTags(e.target.value)} className="h-10" />
      </Field>

      {formError && (
        <p role="alert" className="text-base text-destructive">
          {formError} {formError === errorText("planLimit") && <PlanLink eventId={eventId} />}
        </p>
      )}
      {/* Save stays in reach at the bottom of the modal however long the form is. */}
      <div className="sticky -bottom-5 z-[1] -mx-5 -mb-5 flex flex-row-reverse gap-2 border-t bg-card px-5 py-3 sm:flex-row sm:justify-end">
        <Button type="submit" size="lg" className="flex-1 sm:flex-none" pending={pending}>{t("drawer.save")}</Button>
        <Button type="button" variant="ghost" size="lg" onClick={onDone}>{t("drawer.cancel")}</Button>
      </div>
    </form>
  );
}
