"use client";

import { toast } from "@/components/toast";
import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, CopyPlus, Languages, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { Result } from "@/lib/result";
import { makeLanguageCard, setLanguageCard } from "./actions";

export type LanguageCard = { lang: "en" | "si" | "ta"; name: string; designId: string | null };

const popup = "z-50 grid min-w-64 gap-0.5 rounded-xl border bg-card p-1 text-base shadow-lg outline-none";
const item = "flex cursor-default items-center gap-2 rounded-lg px-2.5 py-2 outline-none select-none data-highlighted:bg-muted [&_svg]:size-4";

/**
 * Card designer: which card guests reading the page in another language see. This card can be used for a
 * language as it is, or copied into a version for that language to translate.
 */
export function LanguageCards({ eventId, designId, cards, flush, onError }: { eventId: string; designId: string; cards: LanguageCard[]; flush: () => Promise<unknown>; onError: (key: string) => void }) {
  const t = useTranslations("design.languages");
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<Result>) =>
    start(async () => {
      await flush(); // a copy is made from what is saved
      const res = await action();
      if (!res.ok) return onError(res.error);
      toast(t("saved"));
      router.refresh();
    });
  const mine = cards.filter((c) => c.designId === designId);

  return (
    <Menu.Root>
      <Menu.Trigger render={<Button variant="outline" size="lg" disabled={pending} />}>
        <Languages aria-hidden /> {mine.length ? t("cardFor", { language: mine.map((c) => c.name).join(", ") }) : t("button")} <ChevronDown aria-hidden className="opacity-60" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="start" sideOffset={6} className="z-50">
          <Menu.Popup className={popup}>
            <p className="max-w-72 px-2.5 py-2 text-sm text-muted-foreground">{t("hint")}</p>
            {cards.map((c) =>
              c.designId === designId ? (
                <Menu.Item key={c.lang} className={item} onClick={() => run(() => setLanguageCard(eventId, null, c.lang))}>
                  <X aria-hidden /> {t("stop", { language: c.name })}
                </Menu.Item>
              ) : (
                <Menu.Group key={c.lang}>
                  <Menu.Item className={item} onClick={() => run(() => makeLanguageCard(eventId, designId, c.lang))}>
                    <CopyPlus aria-hidden /> {t("make", { language: c.name })}
                  </Menu.Item>
                  <Menu.Item className={item} onClick={() => run(() => setLanguageCard(eventId, designId, c.lang))}>
                    <Check aria-hidden /> {t("use", { language: c.name })}
                  </Menu.Item>
                </Menu.Group>
              ),
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
