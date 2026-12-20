"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";

// Shown by the app's and the marketing site's error.tsx when a page breaks (most often a dropped connection),
// instead of Next's blank "Application error". Try again re-renders the page from the server.
export function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations("errors.page");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <main className="grid min-h-[60dvh] place-items-center p-6 text-center">
      <div className="grid max-w-md justify-items-center gap-3">
        <LogoMark className="size-12" />
        <h1 className="font-heading text-3xl font-semibold">{t("title")}</h1>
        <p className="text-base text-muted-foreground">{t("body")}</p>
        <Button
          size="lg"
          pending={pending}
          onClick={() =>
            startTransition(() => {
              router.refresh();
              reset();
            })
          }
        >
          {t("retry")}
        </Button>
      </div>
    </main>
  );
}
