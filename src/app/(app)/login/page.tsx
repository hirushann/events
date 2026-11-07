import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { prototypeMode } from "@/lib/flags";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { safeRedirect } from "@/lib/safe-redirect";
import { currentUserId } from "@/server/access";
import { emailLinkEnabled, googleEnabled } from "@/server/auth";
import { signInWithGoogle } from "./actions";
import { EmailForm } from "./email-form";
import { LoginForm } from "./password-forms";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const t = await getTranslations("login");
  const { sent, callbackUrl } = await searchParams;
  const callback = typeof callbackUrl === "string" ? callbackUrl : undefined;
  // Same check as requireUserId: a token for a deleted account must show the form, not bounce back (redirect loop).
  if (await currentUserId()) redirect(safeRedirect(callback));
  const query = callback ? `?callbackUrl=${encodeURIComponent(callback)}` : "";

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("subtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {sent && emailLinkEnabled() ? (
            <p role="status">{t("checkEmail")}</p>
          ) : (
            <>
              <LoginForm callbackUrl={callback} />
              <p className="text-center text-sm">
                {t("noAccount")}{" "}
                <Link href={`/register${query}`} className="font-medium underline underline-offset-4">
                  {t("createAccount")}
                </Link>
              </p>
              {(emailLinkEnabled() || googleEnabled()) && <p className="text-center text-sm text-muted-foreground">{t("or")}</p>}
              {emailLinkEnabled() && <EmailForm callbackUrl={callback} />}
              {googleEnabled() && (
                <form action={signInWithGoogle}>
                  <input type="hidden" name="callbackUrl" value={callback ?? ""} />
                  <Button type="submit" variant="outline" className="w-full">
                    {t("google")}
                  </Button>
                </form>
              )}
            </>
          )}
        </CardContent>
      </Card>
      {!prototypeMode() && <LanguageSwitcher />}
    </main>
  );
}
