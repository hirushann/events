import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { prototypeMode } from "@/lib/flags";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { safeRedirect } from "@/lib/safe-redirect";
import { currentUserId } from "@/server/access";
import { RegisterForm } from "../login/password-forms";

// Reads the session per request (signed-in hosts are sent on), so the page blocks instead of prerendering a shell.
export const instant = false;

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const t = await getTranslations("login");
  const { callbackUrl } = await searchParams;
  const callback = typeof callbackUrl === "string" ? callbackUrl : undefined;
  // Same check as requireUserId: a token for a deleted account must show the form, not bounce back (redirect loop).
  if (await currentUserId()) redirect(safeRedirect(callback));
  const query = callback ? `?callbackUrl=${encodeURIComponent(callback)}` : "";

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
      <Logo />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{t("registerTitle")}</CardTitle>
          <CardDescription>{t("registerSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <RegisterForm callbackUrl={callback} />
          <p className="text-center text-sm">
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
