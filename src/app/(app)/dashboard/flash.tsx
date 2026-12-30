"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useRef } from "react";
import { toast } from "@/components/toast";
import { restoreEvent } from "./events/actions";

/**
 * Feedback for actions that end in a redirect (the page that asked is gone by then): the action redirects to
 * `…?flash=<key>` and this shows the toast on arrival, then cleans the address. `deleted` offers Undo.
 */
export function Flash() {
  return (
    <Suspense fallback={null}>
      <FlashToast />
    </Suspense>
  );
}

function FlashToast() {
  const t = useTranslations("nav.flash");
  const pathname = usePathname();
  const router = useRouter();
  const flash = useSearchParams().get("flash"); // an action may redirect to the page it was called from
  const shown = useRef("");
  useEffect(() => {
    const url = new URL(window.location.href);
    const key = url.searchParams.get("flash");
    if (!key) {
      shown.current = "";
      return;
    }
    const id = url.searchParams.get("id");
    url.searchParams.delete("flash");
    url.searchParams.delete("id");
    // Through the router, so a later refresh doesn't bring the flag (and the toast) back.
    router.replace(url.pathname + url.search, { scroll: false });
    if (shown.current === `${key}:${id}`) return;
    shown.current = `${key}:${id}`;
    if (key === "applied") toast(t("applied"));
    if (key === "passwordChanged") toast(t("passwordChanged"));
    if (key === "deleted")
      toast(t("deleted"), {
        action: id
          ? {
              label: t("undo"),
              run: async () => {
                const res = await restoreEvent(id);
                toast(t(res.ok ? "restored" : "restoreFailed"), { tone: res.ok ? "ok" : "error" });
                if (res.ok) router.refresh();
              },
            }
          : undefined,
      });
  }, [pathname, flash, t, router]);
  return null;
}
