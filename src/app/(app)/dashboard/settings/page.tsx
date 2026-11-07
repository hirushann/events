import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { prototypeMode } from "@/lib/flags";
import { requireUserId } from "@/server/access";
import { isPlatformAdmin } from "@/server/admin";
import { signOut } from "@/server/auth";
import { db } from "@/server/db";

// Account settings. Only what works: who you're signed in as and sign out (plus the platform admin link outside
// prototype mode, where the admin page has WhatsApp/SMS and top-ups to manage).
export default async function SettingsPage() {
  const userId = await requireUserId();
  const [t, admin, user] = await Promise.all([
    getTranslations(),
    isPlatformAdmin(),
    db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
  ]);
  return (
    <div className="grid max-w-lg gap-6">
      <h1 className="text-2xl font-semibold">{t("nav.settings")}</h1>
      <section className="grid gap-1">
        <h2 className="font-semibold">{t("dashboard.account")}</h2>
        {user?.name && <p>{user.name}</p>}
        <p className="text-muted-foreground">{t("dashboard.signedInAs", { email: user?.email ?? "" })}</p>
      </section>
      {admin && !prototypeMode() && (
        <Link href="/dashboard/admin" className={buttonVariants({ variant: "outline", className: "justify-self-start" })}>
          {t("admin.title")}
        </Link>
      )}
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
  );
}
