"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

/** After a "plan's limit is reached" error: the way out, so the message is never a dead end. */
export function PlanLink({ eventId }: { eventId: string }) {
  const t = useTranslations("errors");
  return (
    <Link href={`/dashboard/events/${eventId}/plan`} className="font-medium text-primary underline underline-offset-4">
      {t("seePlans")}
    </Link>
  );
}
