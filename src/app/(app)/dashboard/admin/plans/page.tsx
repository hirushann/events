import { getTranslations } from "next-intl/server";
import { FEATURES, PAID_PLANS, type Feature, type PaidPlan } from "@/lib/plans";
import { pageTitle } from "@/lib/page-title";
import { requirePlatformAdmin } from "@/server/admin";
import { planInfo } from "@/server/settings";
import { PlansForm } from "../control-forms";

export const generateMetadata = pageTitle("admin", "nav.plans");

function byPlan<T>(value: (plan: PaidPlan) => T) {
  return Object.fromEntries(PAID_PLANS.map((plan) => [plan, value(plan)])) as Record<PaidPlan, T>;
}

/** What each paid plan costs, how many households it holds and which features it has. The pricing section, checkout and limits all read these. */
export default async function AdminPlansPage() {
  await requirePlatformAdmin();
  const [info, t, names, features] = await Promise.all([planInfo(), getTranslations("admin.plans"), getTranslations("plans.names"), getTranslations("plans.features")]);
  return (
    <div className="grid w-full gap-4">
      <p className="max-w-2xl text-base text-muted-foreground">{t("intro")}</p>
      <PlansForm
        names={byPlan((plan) => names(plan))}
        initial={byPlan((plan) => ({ LKR: String(info[plan].LKR), USD: String(info[plan].USD), households: info[plan].households === null ? "" : String(info[plan].households), features: info[plan].features }))}
        featureNames={Object.fromEntries(FEATURES.map((f) => [f, features(f)])) as Record<Feature, string>}
      />
    </div>
  );
}
