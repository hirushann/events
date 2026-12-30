import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { safeRedirect } from "@/lib/safe-redirect";
import { currentUserId } from "@/server/access";
import { emailLinkEnabled, googleEnabled } from "@/server/auth";
import { signInWithGoogle } from "./actions";
import { EmailForm } from "./email-form";
import { LoginForm } from "./password-forms";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("login", "title");

// Reads the session per request (signed-in hosts are sent on), so the page blocks instead of prerendering a shell.
export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const t = await getTranslations("login");
  const { sent, reset, callbackUrl } = await searchParams;
  const callback = typeof callbackUrl === "string" ? callbackUrl : undefined;
  // Same check as requireUserId: a token for a deleted account must show the form, not bounce back (redirect loop).
  if (await currentUserId()) redirect(safeRedirect(callback));
  const query = callback ? `?callbackUrl=${encodeURIComponent(callback)}` : "";

  return (
    <AuthShell title={t("title")} subtitle={t("subtitle")} languages>
      {sent && emailLinkEnabled() ? (
        <p role="status">{t("checkEmail")}</p>
      ) : (
        <>
          {reset && (
            <p role="status" className="notice notice-success">
              {t("resetDone")}
            </p>
          )}
          <LoginForm callbackUrl={callback} />
          <p className="text-center text-base">
            {t("noAccount")}{" "}
            <Link href={`/register${query}`} className="font-medium underline underline-offset-4">
              {t("createAccount")}
            </Link>
          </p>
          {(emailLinkEnabled() || googleEnabled()) && <p className="text-center text-base text-muted-foreground">{t("or")}</p>}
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
    </AuthShell>
  );
}
