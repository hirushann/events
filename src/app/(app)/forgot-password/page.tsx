import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ForgotPasswordForm } from "../login/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("login", "forgotTitle");

export default async function ForgotPasswordPage() {
  const t = await getTranslations("login");
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
      <Logo />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle as="h1">{t("forgotTitle")}</CardTitle>
          <CardDescription>{t("forgotSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <ForgotPasswordForm />
          <Link href="/login" className="text-center text-base underline underline-offset-4">
            {t("backToSignIn")}
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
