import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { prototypeMode } from "@/lib/flags";
import { requireUserId } from "@/server/access";
import { isPlatformAdmin } from "@/server/admin";
import { signOut } from "@/server/auth";
import { db } from "@/server/db";
import { DeleteAccountForm, PasswordForm, ProfileForm } from "./account-forms";

// Account settings: details, password, sign out, delete account (plus the platform admin link outside prototype
// mode, where the admin page has WhatsApp/SMS and top-ups to manage).
export default async function SettingsPage() {
  const userId = await requireUserId();
  const [t, admin, user] = await Promise.all([
    getTranslations(),
    isPlatformAdmin(),
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true } }),
  ]);
  const section = "grid gap-4 rounded-xl border p-5";
  return (
    <div className="grid max-w-lg gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-4xl font-semibold">{t("nav.settings")}</h1>
        <form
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
