import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { prototypeMode } from "@/lib/flags";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { planFromParam } from "@/lib/plans";
import { safeRedirect } from "@/lib/safe-redirect";
import { signupSource } from "@/lib/signup-source";
import { currentUserId } from "@/server/access";
import { db } from "@/server/db";
import { RegisterForm } from "../login/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("login", "registerTitle");

// Reads the session per request (signed-in hosts are sent on), so the page blocks instead of prerendering a shell.
export const instant = false;

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const [t, tPlans] = await Promise.all([getTranslations("login"), getTranslations("plans")]);
  const { callbackUrl, plan: planParam, ref } = await searchParams;
  const callback = typeof callbackUrl === "string" ? callbackUrl : undefined;
  // The plan picked on the pricing page (?plan=signature); kept through sign-up and stored on the account.
  const plan = planFromParam(planParam);
  // Same check as requireUserId: a token for a deleted account must show the form, not bounce back (redirect loop).
  const userId = await currentUserId();
  if (userId) {
    // Already signed in: remember the choice and carry on.
    if (plan) await db.user.update({ where: { id: userId }, data: { intendedPlan: plan } });
    redirect(safeRedirect(callback));
  }
  const query = callback ? `?callbackUrl=${encodeURIComponent(callback)}` : "";

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
      <Logo />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle as="h1">{t("registerTitle")}</CardTitle>
          <CardDescription>{t("registerSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {plan && <p className="rounded-lg border border-brass/40 bg-paper px-3 py-2 text-base">{t("planNote", { plan: tPlans(`names.${plan}`) })}</p>}
          <RegisterForm callbackUrl={callback} plan={plan ?? undefined} source={signupSource(ref) ?? undefined} />
          <p className="text-center text-base">
            {t("haveAccount")}{" "}
            <Link href={`/login${query}`} className="font-medium underline underline-offset-4">
              {t("signIn")}
            </Link>
          </p>
        </CardContent>
      </Card>
      {!prototypeMode() && <LanguageSwitcher />}
    </main>
  );
}
