import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signInWithGoogle } from "./actions";
import { EmailForm } from "./email-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const t = await getTranslations("login");
  const { sent, callbackUrl } = await searchParams;
  const callback = typeof callbackUrl === "string" ? callbackUrl : undefined;

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("subtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {sent ? (
            <p role="status">{t("checkEmail")}</p>
          ) : (
            <>
              <EmailForm callbackUrl={callback} />
              <p className="text-center text-sm text-muted-foreground">{t("or")}</p>
              <form action={signInWithGoogle}>
                <input type="hidden" name="callbackUrl" value={callback ?? ""} />
                <Button type="submit" variant="outline" className="w-full">
                  {t("google")}
                </Button>
              </form>
            </>
          )}
        </CardContent>
      </Card>
      <LanguageSwitcher />
    </main>
  );
}
