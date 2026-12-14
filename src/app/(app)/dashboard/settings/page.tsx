import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { prototypeMode } from "@/lib/flags";
import { requireUserId } from "@/server/access";
import { isPlatformAdmin } from "@/server/admin";
import { signOut } from "@/server/auth";
import { db } from "@/server/db";
import { DeleteAccountForm, PasswordForm, ProfileForm } from "./account-forms";

// Account settings: details, password, plan, sign out (phones), delete account (plus the platform admin link outside prototype
// mode, where the admin page has WhatsApp/SMS and top-ups to manage).
export default async function SettingsPage() {
  const userId = await requireUserId();
  const [t, admin, user] = await Promise.all([
    getTranslations(),
    isPlatformAdmin(),
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true } }),
  ]);
  // Plans are per event, so the Plan section lists the events this user owns (scoped by membership).
  const owned = await db.event.findMany({
    where: { deletedAt: null, members: { some: { userId, role: "OWNER" } } },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, plan: true },
  });
  const section = "grid gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:p-6";
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-4xl font-semibold">{t("nav.settings")}</h1>
        {/* Wider screens sign out from the sidebar; phones have no sidebar, so the button lives here. */}
        <form
          className="md:hidden"
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <Button type="submit" variant="outline">
            {t("nav.signOut")}
          </Button>
        </form>
      </div>
      <section aria-labelledby="profile-title" className={section}>
        <h2 id="profile-title" className="font-semibold">{t("account.profile")}</h2>
        <ProfileForm name={user.name ?? ""} email={user.email} />
      </section>
      <section aria-labelledby="password-title" className={section}>
        <h2 id="password-title" className="font-semibold">{t("account.passwordTitle")}</h2>
        <PasswordForm />
      </section>
      <section aria-labelledby="plan-title" className={section}>
        <div className="grid gap-1">
          <h2 id="plan-title" className="font-semibold">{t("account.planTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("account.planBody")}</p>
        </div>
        {owned.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("account.planNone")}</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {owned.map((event) => (
              <li key={event.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <Link href={`/dashboard/events/${event.id}`} className="min-w-0 truncate font-medium underline-offset-4 hover:underline">
                  {event.title}
                </Link>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${event.plan === "PREMIUM" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                  {t(`account.plans.${event.plan}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {admin && !prototypeMode() && (
        <Link href="/dashboard/admin" className={buttonVariants({ variant: "outline", className: "justify-self-start" })}>
          {t("admin.title")}
        </Link>
      )}
      <section aria-labelledby="danger-title" className={`${section} border-destructive/40`}>
        <h2 id="danger-title" className="font-semibold text-destructive">{t("account.dangerTitle")}</h2>
        <DeleteAccountForm />
      </section>
    </div>
  );
}
