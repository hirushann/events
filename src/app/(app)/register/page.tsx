import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { planFromParam } from "@/lib/plans";
import { safeRedirect } from "@/lib/safe-redirect";
import { signupSource } from "@/lib/signup-source";
import { currentUserId } from "@/server/access";
import { db } from "@/server/db";
import { RegisterForm } from "../login/password-forms";
import { pageTitle } from "@/lib/page-title";
import { getSettings } from "@/server/settings";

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
  const { signupsOpen: open } = await getSettings();
  const query = callback ? `?callbackUrl=${encodeURIComponent(callback)}` : "";

  return (
    <AuthShell title={t("registerTitle")} subtitle={t("registerSubtitle")} languages>
      {plan && <p className="rounded-lg border border-border bg-accent px-3 py-2 text-base">{t("planNote", { plan: tPlans(`names.${plan}`) })}</p>}
      {!open && <p role="status" className="notice">{t("signupsClosed")}</p>}
      <RegisterForm callbackUrl={callback} plan={plan ?? undefined} source={signupSource(ref) ?? undefined} />
      <p className="text-center text-base">
        {t("haveAccount")}{" "}
        <Link href={`/login${query}`} className="font-medium underline underline-offset-4">
          {t("signIn")}
        </Link>
      </p>
    </AuthShell>
  );
}
