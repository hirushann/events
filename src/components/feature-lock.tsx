import { Lock } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { planWith, type Feature, type Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { planInfo } from "@/server/settings";

/**
 * Stands where a feature would be when the event's plan doesn't include it: says so, names the plan that does, and
 * leads to the Plan page. `compact` for a place inside another panel or a sheet.
 */
export async function FeatureLock({ eventId, plan, feature, compact = false }: { eventId: string; plan: Plan; feature: Feature; compact?: boolean }) {
  const [t, info] = await Promise.all([getTranslations("plans"), planInfo()]);
  const from = planWith(feature, info);
  return (
    <div className={cn("grid justify-items-start gap-3", compact ? "notice" : "panel panel-pad")}>
      <div className="grid gap-1">
        <p className="flex items-center gap-2 font-semibold text-foreground">
          <Lock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          {t("lock.title", { feature: t(`features.${feature}`), plan: t(`names.${plan}`) })}
        </p>
        <p className="text-base text-muted-foreground">{from ? t("lock.body", { plan: t(`names.${from}`) }) : t("lock.none")}</p>
      </div>
      {from && (
        <Link href={`/dashboard/events/${eventId}/plan`} className={buttonVariants({ variant: compact ? "outline" : "default", size: "lg" })}>
          {t("lock.cta")}
        </Link>
      )}
    </div>
  );
}
