"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// Native select/textarea (light on low-end phones) styled like ui/input.
const control =
  "w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-base dark:bg-input/30";

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(control, "h-10 py-0", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea rows={3} className={cn(control, className)} {...props} />;
}

/** Turns an `errors.*` key from a Server Action / Zod into text; unknown keys fall back to "invalid". */
export function useErrorText() {
  const t = useTranslations("errors");
  return (key?: string) => (key ? (t.has(key) ? t(key) : t("invalid")) : undefined);
}

/** Label + control + hint + error, wired up for screen readers. The control must use id={id}. */
export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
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
