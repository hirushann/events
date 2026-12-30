import { ArrowLeft, Globe } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PAID_PLANS, planFits, planHighlights, upgradePrice } from "@/lib/plans";
import { planInfo, support as supportContact } from "@/server/settings";
import { cn } from "@/lib/utils";
import { requireEventAccess } from "@/server/access";
import { db } from "@/server/db";
import { paymentsEnabled } from "@/server/paymentslk";
import { ConfirmPayment } from "./confirm-payment";
import { PlanPicker, type PlanOption } from "./plan-picker";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("plans", "title");

// Choose and pay for the event's plan. payments.lk sends the host back here with ?order=<payment id>; the plan changes
// once the payment is confirmed, by its webhook or by <ConfirmPayment> reading it back, so it may briefly be pending.
export default async function PlanPage({ params, searchParams }: PageProps<"/dashboard/events/[eventId]/plan">) {
  const { eventId } = await params;
  const { event, role, userId } = await requireEventAccess(eventId, "COHOST");
  const { order, cancelled } = await searchParams;
  const [t, households, user, payment] = await Promise.all([
    getTranslations("plans"),
    db.household.count({ where: { eventId: event.id, deletedAt: null } }),
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true, intendedPlan: true } }),
    typeof order === "string"
      ? db.payment.findFirst({ where: { id: order, eventId: event.id, userId }, select: { status: true, plan: true } })
      : null,
  ]);
  const [info, contact] = await Promise.all([planInfo(), supportContact()]);
  const support = contact.whatsapp;

  const options: PlanOption[] = PAID_PLANS.map((plan) => ({
    plan,
    price: info[plan].LKR,
    upgrade: upgradePrice(event.plan, plan, info),
    limit: info[plan].households,
    fits: planFits(plan, households, info),
    ...planHighlights(plan, info),
  }));
  const preferred = user.intendedPlan && user.intendedPlan !== "FREE" ? user.intendedPlan : null;
  const status = payment ? (payment.status === "PAID" ? "paid" : payment.status === "PENDING" ? "pending" : "failed") : cancelled ? "cancelled" : null;
  const tone = status === "paid" ? "border-success/40 bg-success/10" : status === "pending" ? "border-border bg-muted" : "border-destructive/40 bg-destructive/5";

  return (
    <div className="grid w-full gap-6">
      <div className="grid gap-1">
        <h2 className="text-2xl">{t("title")}</h2>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      {status && (
        <div role="status" className={`notice grid gap-2 p-4 ${tone}`}>
          <p className="font-medium">{t(`status.${status}`, { plan: payment?.plan ? t(`names.${payment.plan}`) : "" })}</p>
          {status === "pending" && typeof order === "string" && (
            <ConfirmPayment eventId={event.id} paymentId={order} label={t("status.pending")} slow={t("status.slow")} support={support} supportLabel={t("status.support")} />
          )}
          {status === "paid" &&
            (event.status === "DRAFT" && role !== "HELPER" ? (
              <Link href={`/dashboard/events/${event.id}?publish=1`} className={cn(buttonVariants({ size: "lg" }), "justify-self-start")}>
                <Globe aria-hidden /> {t("publishNow")}
              </Link>
            ) : (
              <Link href={`/dashboard/events/${event.id}`} className="flex items-center gap-1 text-base font-medium underline-offset-4 hover:underline">
                <ArrowLeft className="size-4" aria-hidden /> {t("backToEvent")}
              </Link>
            ))}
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
        email={user.email}
        locked={status === "pending"} // no second checkout while this one is confirmed (startCheckout checks too)
      />
    </div>
  );
}
