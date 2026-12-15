"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useErrorText } from "@/components/form";
import { slugSchema } from "@/lib/events";
import { checkSlug } from "./actions";

export type SlugStatus = "idle" | "checking" | "available" | "taken" | "invalid";

/** Live availability for a slug input. `current` (the event's own slug) counts as available. */
export function useSlugStatus(slug: string, current?: string): SlugStatus {
  const parsed = slugSchema.safeParse(slug);
  const value = parsed.success ? parsed.data : null;
  // Only the server's answer is state; everything else is derived from the input.
  const [checked, setChecked] = useState<{ slug: string; available: boolean }>();

  useEffect(() => {
    if (!value || value === current) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const res = await checkSlug(value);
      if (!stale && res.ok) setChecked({ slug: value, available: res.data.available });
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [value, current]);

  if (!slug) return "idle";
  if (!value) return "invalid";
  if (value === current) return "available";
  if (checked?.slug !== value) return "checking";
  return checked.available ? "available" : "taken";
}

export function SlugStatusText({ status }: { status: SlugStatus }) {
  const t = useTranslations("wizard");
  const errorText = useErrorText();
  const text = {
    idle: null,
    checking: t("slugChecking"),
    available: t("slugAvailable"),
    taken: errorText("slugTaken"),
    invalid: errorText("slugFormat"),
  }[status];
  if (!text) return null;
  return (
    <p aria-live="polite" className={status === "available" ? "text-base text-green-700 dark:text-green-400" : "text-base text-muted-foreground"}>
      {text}
    </p>
  );
}
