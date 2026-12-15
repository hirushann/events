import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/logo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { resetTokenValid } from "@/server/account";
import { ResetPasswordForm } from "../login/password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("login", "resetTitle");

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  await connection(); // the token check reads the clock
  const t = await getTranslations("login");
  const { token } = await searchParams;
  const valid = typeof token === "string" && token.length <= 200 && (await resetTokenValid(token));
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
      <Logo />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle as="h1">{t("resetTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {valid ? (
            <ResetPasswordForm token={token} />
          ) : (
            <>
              <p role="alert" className="text-base text-destructive">{t("errors.resetInvalid")}</p>
              <Link href="/forgot-password" className="text-base underline underline-offset-4">
                {t("forgotTitle")}
              </Link>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
