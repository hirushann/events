import "server-only";
import { hasFeature, type Feature, type Plan } from "@/lib/plans";
import { planInfo } from "./settings";

/**
 * Does an event on this plan get the feature? What each plan includes is set by the platform admin (Admin → Plans).
 * Check it in the page (show `<FeatureLock>` instead) and again in every action or route of the feature.
 */
export async function eventHas(plan: Plan, feature: Feature): Promise<boolean> {
  return hasFeature(plan, feature, await planInfo());
}
