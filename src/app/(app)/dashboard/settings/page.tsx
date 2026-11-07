import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button, buttonVariants } from "@/components/ui/button";
import { isPlatformAdmin } from "@/server/admin";
import { signOut } from "@/server/auth";

export default async function SettingsPage() {
  const [t, admin] = await Promise.all([getTranslations(), isPlatformAdmin()]);
  return (
    <>
      <h1 className="text-2xl font-semibold">{t("nav.settings")}</h1>
      <p className="mt-2 text-muted-foreground">{t("dashboard.comingSoon")}</p>
      {admin && (
        <Link href="/dashboard/admin" className={buttonVariants({ variant: "outline", className: "mt-6" })}>
          {t("admin.title")}
        </Link>
      )}
      <form
        className="mt-6"
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <Button type="submit" variant="outline">
          {t("nav.signOut")}
        </Button>
      </form>
    </>
  );
}
