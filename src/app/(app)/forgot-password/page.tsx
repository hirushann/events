import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "../login/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("login", "forgotTitle");

export default async function ForgotPasswordPage() {
  const t = await getTranslations("login");
  return (
    <AuthShell title={t("forgotTitle")} subtitle={t("forgotSubtitle")}>
      <ForgotPasswordForm />
      <Link href="/login" className="tap justify-self-center text-base underline underline-offset-4">
        {t("backToSignIn")}
      </Link>
    </AuthShell>
  );
}
