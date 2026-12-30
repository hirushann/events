import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { householdLimit } from "@/lib/plans";
import { planInfo } from "@/server/settings";
import { requireUserId } from "@/server/access";
import { isPlatformAdmin } from "@/server/admin";
import { signOut } from "@/server/auth";
import { db } from "@/server/db";
import { DeleteAccountForm, PasswordForm, ProfileForm } from "./account-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("nav", "settings");

// Account settings: details, password, plan, sign out (phones), delete account (plus the platform admin link outside prototype
// mode, where the admin page has WhatsApp/SMS and top-ups to manage).
export default async function SettingsPage() {
  const userId = await requireUserId();
  const [t, format, admin, plans, user] = await Promise.all([
    getTranslations(),
    getFormatter(),
    isPlatformAdmin(),
    planInfo(),
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true } }),
  ]);
  // Plans are per event, so the Plan section lists the events this user owns (scoped by membership), with how
  // much of each plan's household limit is used. Receipts are this user's own payments.
  const [owned, payments, account] = await Promise.all([
    db.event.findMany({
      where: { deletedAt: null, members: { some: { userId, role: "OWNER" } } },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, plan: true, _count: { select: { households: { where: { deletedAt: null } } } } },
    }),
    db.payment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, plan: true, credits: true, amount: true, currency: true, status: true, createdAt: true, paidAt: true, event: { select: { title: true } } },
    }),
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { intendedPlan: true } }),
  ]);
  const section = "panel panel-split";
  return (
    <div className="grid w-full gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-4xl">{t("nav.settings")}</h1>
        {/* Wider screens sign out from the sidebar; phones have no sidebar, so the button lives here. */}
        <form
          className="md:hidden"
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <Button type="submit" variant="outline" size="lg">
            {t("nav.signOut")}
          </Button>
        </form>
      </div>
      <section aria-labelledby="profile-title" className={section}>
        <h2 id="profile-title" className="text-lg">{t("account.profile")}</h2>
        <div className="max-w-lg"><ProfileForm name={user.name ?? ""} email={user.email} /></div>
      </section>
      <section aria-labelledby="password-title" className={section}>
        <h2 id="password-title" className="text-lg">{t("account.passwordTitle")}</h2>
        <div className="max-w-lg"><PasswordForm /></div>
      </section>
      <section aria-labelledby="plan-title" className={section}>
        <div className="grid content-start gap-1">
          <h2 id="plan-title" className="text-lg">{t("account.planTitle")}</h2>
          <p className="text-base text-muted-foreground">{t("account.planBody")}</p>
        </div>
        <div className="grid content-start gap-3">
          {account.intendedPlan && account.intendedPlan !== "FREE" && (
            <p className="text-base text-muted-foreground">{t("account.signupPlan", { plan: t(`plans.names.${account.intendedPlan}`) })}</p>
          )}
        {owned.length === 0 ? (
          <p className="text-base text-muted-foreground">{t("account.planNone")}</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {owned.map((event) => {
              const limit = householdLimit(event.plan, plans);
              const count = event._count.households;
              return (
                <li key={event.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
                  <div className="grid min-w-0">
                    <Link href={`/dashboard/events/${event.id}`} className="tap truncate font-medium underline-offset-4 hover:underline">
                      {event.title}
                    </Link>
                    <span className="text-sm text-muted-foreground">
                      {limit === null ? t("account.planUsageUnlimited", { count }) : t("account.planUsage", { count, limit })}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${event.plan === "FREE" ? "bg-secondary" : "bg-primary text-primary-foreground"}`}>
                      {t(`plans.names.${event.plan}`)}
                    </span>
                    {event.plan !== "HERITAGE" && (
                      <Link href={`/dashboard/events/${event.id}/plan`} className={buttonVariants({ variant: "outline", size: "lg" })}>
                        {t(event.plan === "FREE" ? "account.planChoose" : "account.planUpgrade")}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        </div>
      </section>
      <section aria-labelledby="receipts-title" className={section}>
        <h2 id="receipts-title" className="text-lg">{t("account.receiptsTitle")}</h2>
        {payments.length === 0 ? (
          <p className="text-base text-muted-foreground">{t("account.receiptsNone")}</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-base">
              <thead className="text-sm text-muted-foreground">
                <tr className="border-b">
                  <th scope="col" className="px-4 py-2 font-medium">{t("account.receiptDate")}</th>
                  <th scope="col" className="px-4 py-2 font-medium">{t("account.receiptItem")}</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">{t("account.receiptAmount")}</th>
                  <th scope="col" className="px-4 py-2 font-medium">{t("account.receiptStatus")}</th>
                  <th scope="col" className="px-4 py-2"><span className="sr-only">{t("account.viewReceipt")}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {payments.map((p) => {
                  const event = p.event?.title ?? t("account.itemDeletedEvent");
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-2 whitespace-nowrap">{format.dateTime(p.paidAt ?? p.createdAt, { dateStyle: "medium" })}</td>
                      <td className="px-4 py-2">
                        {p.plan ? t("account.itemPlan", { plan: t(`plans.names.${p.plan}`), event }) : t("account.itemCredits", { count: p.credits ?? 0, event })}
                      </td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">{format.number(Number(p.amount), { style: "currency", currency: p.currency })}</td>
                      <td className="px-4 py-2">{t(`account.paymentStatus.${p.status}`)}</td>
                      <td className="px-4 py-2 text-right">
                        {p.status === "PAID" && (
                          <Link href={`/dashboard/settings/receipts/${p.id}`} className="font-medium underline underline-offset-4">
                            {t("account.viewReceipt")}
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {admin && (
        <Link href="/dashboard/admin" className={buttonVariants({ variant: "outline", size: "lg", className: "justify-self-start" })}>
          {t("admin.heading")}
        </Link>
      )}
      <section aria-labelledby="danger-title" className={`${section} border-destructive/30`}>
        <h2 id="danger-title" className="text-lg">{t("account.dangerTitle")}</h2>
        <div className="max-w-lg"><DeleteAccountForm /></div>
      </section>
    </div>
  );
}
