import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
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
    <AuthShell title={t("resetTitle")}>
      {valid ? (
        <ResetPasswordForm token={token} />
      ) : (
        <>
          <p role="alert" className="text-base text-destructive">{t("errors.resetInvalid")}</p>
          <Link href="/forgot-password" className="tap justify-self-start text-base underline underline-offset-4">
            {t("forgotTitle")}
          </Link>
        </>
      )}
    </AuthShell>
  );
}
