import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo, LogoMark } from "@/components/logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prototypeMode } from "@/lib/flags";

/** Sign-in, register and password pages: the form, and beside it on wide screens the brand's petal pattern with the mark. */
export async function AuthShell({ title, subtitle, languages = false, children }: { title: string; subtitle?: string; /** Show the language switcher. */ languages?: boolean; children: ReactNode }) {
  const t = await getTranslations("app");
  return (
    <div className="grid flex-1 lg:grid-cols-[1fr_minmax(0,0.85fr)]">
      <main className="flex flex-col items-center justify-center gap-6 p-4">
        <Logo />
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle as="h1" className="text-2xl">{title}</CardTitle>
            {subtitle && <CardDescription>{subtitle}</CardDescription>}
          </CardHeader>
          <CardContent className="grid gap-4">{children}</CardContent>
        </Card>
        {languages && !prototypeMode() && <LanguageSwitcher />}
      </main>
      <div aria-hidden className="hidden place-items-center bg-nelum bg-[url(/brand/petals.svg)] p-12 lg:grid">
        <div className="grid max-w-md justify-items-center gap-6 rounded-[2.5rem] bg-nelum px-10 py-12 text-center text-rice">
          <LogoMark tone="dark" lighting="once" className="h-32 w-36" />
          <p className="font-heading text-4xl">{t("tagline")}</p>
        </div>
      </div>
    </div>
  );
}
