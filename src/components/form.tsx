"use client";

import { useTranslations } from "next-intl";
import { Select as S } from "@base-ui/react/select";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { Children, Fragment, isValidElement, type ComponentProps, type Dispatch, type ReactElement, type ReactNode, type SetStateAction } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// One look for every control: the same border, radius and focus ring as ui/input.
const control =
  "w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-base dark:bg-input/30";

type Opt = { value: string; label: ReactNode; disabled?: boolean };
type OptGroup = { label?: string; options: Opt[] };
type OptionProps = { value?: string | number; label?: string; disabled?: boolean; children?: ReactNode };

/** Reads `<option>` / `<optgroup>` children, so call sites are written like a native select. */
function readOptions(children: ReactNode): OptGroup[] {
  const groups: OptGroup[] = [];
  let loose: OptGroup | null = null;
  const option = (el: ReactElement<OptionProps>): Opt => ({ value: String(el.props.value ?? el.props.children ?? ""), label: el.props.children, disabled: el.props.disabled });
  const walk = (nodes: ReactNode, into?: OptGroup) =>
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) return;
      const el = child as ReactElement<OptionProps>;
      if (el.type === Fragment) walk(el.props.children, into);
      else if (el.type === "optgroup") {
        const group: OptGroup = { label: el.props.label, options: [] };
        groups.push(group);
        loose = null;
        walk(el.props.children, group);
      } else if (el.type === "option") {
        if (into) into.options.push(option(el));
        else {
          if (!loose) groups.push((loose = { options: [] }));
          loose.options.push(option(el));
        }
      }
    });
  walk(children);
  return groups;
}

export type SelectProps = {
  id?: string;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  /** Shaped like a native change event, so handlers read `e.target.value`. */
  onChange?: (e: { target: { value: string; name?: string } }) => void;
  onBlur?: () => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/**
 * The app's select: a styled trigger and list (not the browser's), written with `<option>` children.
 * Guest pages keep the native element (`language-switcher.tsx`): smaller, and safest in WhatsApp's browser.
 */
export function Select({ id, name, value, defaultValue, onChange, onBlur, disabled, required, className, children, ...aria }: SelectProps) {
  const groups = readOptions(children);
  const items = groups.flatMap((g) => g.options).map(({ value, label }) => ({ value, label }));
  const item = (o: Opt) => (
    <S.Item key={o.value} value={o.value} disabled={o.disabled} className="flex cursor-default items-center gap-2 rounded-lg px-2.5 py-2 text-base outline-none select-none data-disabled:opacity-50 data-highlighted:bg-muted">
      <S.ItemText className="min-w-0 flex-1">{o.label}</S.ItemText>
      <S.ItemIndicator>
        <Check className="size-4 text-primary" aria-hidden />
      </S.ItemIndicator>
    </S.Item>
  );
  return (
    <S.Root
      items={items}
      name={name}
      disabled={disabled}
      required={required}
      value={value === undefined ? undefined : String(value)}
      defaultValue={defaultValue === undefined ? undefined : String(defaultValue)}
      onValueChange={(next) => onChange?.({ target: { value: String(next ?? ""), name } })}
    >
      <S.Trigger id={id} onBlur={onBlur} {...aria} className={cn(control, "flex h-10 cursor-default items-center justify-between gap-2 py-0 text-left select-none data-disabled:opacity-50 data-popup-open:border-ring", className)}>
        <span className="min-w-0 truncate">
          <S.Value />
        </span>
        <S.Icon>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Positioner alignItemWithTrigger={false} sideOffset={4} className="z-[90]">
          <S.Popup className="max-h-[min(var(--available-height),22rem)] min-w-[var(--anchor-width)] overflow-y-auto rounded-xl border bg-card p-1 shadow-raised outline-none transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0">
            {groups.map((g, i) =>
              g.label ? (
                <S.Group key={i}>
                  <S.GroupLabel className="px-2.5 pt-2 pb-1 text-sm font-medium text-muted-foreground">{g.label}</S.GroupLabel>
                  {g.options.map(item)}
                </S.Group>
              ) : (
                <Fragment key={i}>{g.options.map(item)}</Fragment>
              ),
            )}
          </S.Popup>
        </S.Positioner>
      </S.Portal>
    </S.Root>
  );
}

/** A styled checkbox (see `.check` in globals.css); still a real input, so forms and labels work as usual. */
export function Checkbox({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return <input type="checkbox" className={cn("check", className)} {...props} />;
}

/** A button that picks one file. The input stays in the page (hidden) so it can be labelled and tested. */
export function FileButton({
  accept,
  onFile,
  busy,
  disabled,
  children,
  className,
  variant = "outline",
  "aria-label": ariaLabel,
}: {
  accept: string;
  onFile: (file: File) => void;
  busy?: boolean;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
  variant?: "default" | "outline" | "ghost";
  "aria-label"?: string;
}) {
  return (
    <label aria-busy={busy || undefined} className={cn(buttonVariants({ variant, size: "lg" }), "cursor-pointer has-focus-visible:ring-3 has-focus-visible:ring-ring/50", (busy || disabled) && "pointer-events-none opacity-60", className)}>
      {busy && <Loader2 className="animate-spin" aria-hidden />}
      {children}
      <input
        type="file"
        accept={accept}
        aria-label={ariaLabel}
        disabled={busy || disabled}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea rows={3} className={cn(control, className)} {...props} />;
}

/** Turns an `errors.*` key from a Server Action / Zod into text; unknown keys fall back to "invalid". */
export function useErrorText() {
  const t = useTranslations("errors");
  return (key?: string) => (key ? (t.has(key) ? t(key) : t("invalid")) : undefined);
}

/**
 * Checks one field when the person leaves it, so a mistake shows before Save: `onBlur={check("name")}`.
 * `read` returns what the form would send; only that field's message is set.
 * Call `edited("name")` from the field's onChange: its message goes as soon as they start fixing it. Clearing on
 * blur instead would move the form under the pointer, and a click on Save could miss.
 */
export function useBlurCheck(schema: { safeParse: (input: unknown) => { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } } }, read: () => unknown, setErrors: Dispatch<SetStateAction<Record<string, string>>>) {
  const without = (errors: Record<string, string>, field: string) => {
    const rest = { ...errors };
    delete rest[field];
    return rest;
  };
  return {
    check: (field: string) => () => {
      const parsed = schema.safeParse(read());
      const found = parsed.success ? undefined : parsed.error?.issues.find((i) => i.path.join(".") === field)?.message;
      if (found) setErrors((errors) => ({ ...without(errors, field), [field]: found }));
    },
    edited: (field: string) => setErrors((errors) => (errors[field] ? without(errors, field) : errors)),
  };
}

/** Label + control + hint + error, wired up for screen readers. The control must use id={id}. */
export function Field({
  id,
  label,
  hint,
  error: raw,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  // "Required." says nothing about which box; with a plain-text label the message names the field instead.
  const t = useTranslations();
  const named = (key: "required" | "tooLong") =>
    typeof label === "string" && t.has(`errors.${key}`) && raw === t(`errors.${key}`) ? t(`errors.${key}Field`, { field: label }) : undefined;
  const error = named("required") ?? named("tooLong") ?? raw;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-base text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** aria props for the control inside <Field>. */
export const describe = (id: string, error?: string) => ({
  id,
  "aria-invalid": !!error || undefined,
  "aria-describedby": error ? `${id}-error` : `${id}-hint`,
});
