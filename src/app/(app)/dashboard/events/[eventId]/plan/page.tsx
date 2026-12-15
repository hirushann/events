import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PAID_PLANS, PLAN_INFO, planFits, upgradePrice } from "@/lib/plans";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { paymentsEnabled } from "@/server/payhere";
import { AutoRefresh } from "../rsvps/auto-refresh";
import { PlanPicker, type PlanOption } from "./plan-picker";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("plans", "title");

// Choose and pay for the event's plan. PayHere sends the host back here with ?order=<payment id>; the plan itself
// changes when PayHere's notification reaches /api/payhere/notify, so a just-returned payment may still be pending.
export default async function PlanPage({ params, searchParams }: PageProps<"/dashboard/events/[eventId]/plan">) {
  const { eventId } = await params;
  const { event, role, userId } = await requireEventAccess(eventId, "COHOST");
  const { order, cancelled } = await searchParams;
  const [t, households, user, payment] = await Promise.all([
    getTranslations("plans"),
    db.household.count({ where: { eventId: event.id, deletedAt: null } }),
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, intendedPlan: true } }),
    typeof order === "string"
      ? db.payment.findFirst({ where: { id: order, eventId: event.id, userId }, select: { status: true, plan: true } })
      : null,
  ]);

  const options: PlanOption[] = PAID_PLANS.map((plan) => ({
    plan,
    price: PLAN_INFO[plan].LKR,
    upgrade: upgradePrice(event.plan, plan),
    limit: PLAN_INFO[plan].households,
    fits: planFits(plan, households),
  }));
  const preferred = user.intendedPlan && user.intendedPlan !== "FREE" ? user.intendedPlan : null;
  const status = payment ? (payment.status === "PAID" ? "paid" : payment.status === "PENDING" ? "pending" : "failed") : cancelled ? "cancelled" : null;
  const tone = status === "paid" ? "border-success/40 bg-success/10" : status === "pending" ? "border-brass/40 bg-paper" : "border-destructive/40 bg-destructive/5";

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-6">
      <div className="grid gap-1">
        <h2 className="text-2xl font-semibold">{t("title")}</h2>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      {status && (
        <div role="status" className={`grid gap-2 rounded-2xl border p-4 ${tone}`}>
          <p className="font-medium">{t(`status.${status}`, { plan: payment?.plan ? t(`names.${payment.plan}`) : "" })}</p>
          {status === "pending" && <AutoRefresh seconds={4} label={t("status.pending")} />}
          {status === "paid" && (
            <Link href={`/dashboard/events/${event.id}`} className="flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline">
              <ArrowLeft className="size-4" aria-hidden /> {t("backToEvent")}
            </Link>
          )}
        </div>
      )}
      <PlanPicker
        eventId={event.id}
        current={event.plan}
        households={households}
        options={options}
        preferred={preferred}
        enabled={paymentsEnabled()}
        owner={role === "OWNER"}
        defaultName={user.name ?? ""}
      />
    </div>
  );
}
