"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import { BookOpen, CircleHelp, Keyboard, Mail, MessageCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SHORTCUTS } from "@/lib/design/shortcuts";

const GUIDES = ["start", "design", "guests", "share", "rsvps", "seating"] as const;
type Contact = { href: string; label: string } | null;

const item = "flex cursor-default items-center gap-2.5 rounded-lg px-2.5 py-2 text-base outline-none select-none data-highlighted:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground";

/** The "?" in the app shell: short guides, the designer's shortcuts, and how to reach support (when it is set up). */
export function HelpMenu({ whatsapp, email, className }: { whatsapp: Contact; email: Contact; className?: string }) {
  const t = useTranslations("nav.help");
  const k = useTranslations("design.shortcutList");
  const [open, setOpen] = useState<"guides" | "shortcuts" | null>(null);
  return (
    <>
      <Menu.Root>
        <Menu.Trigger render={<Button variant="ghost" size="icon-lg" tip={false} aria-label={t("label")} className={className} />}>
          <CircleHelp aria-hidden />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={6} align="end" className="z-[70]">
            <Menu.Popup className="min-w-56 rounded-xl border bg-card p-1 shadow-raised outline-none">
              <Menu.Item className={item} onClick={() => setOpen("guides")}>
                <BookOpen aria-hidden /> {t("guides")}
              </Menu.Item>
              <Menu.Item className={item} onClick={() => setOpen("shortcuts")}>
                <Keyboard aria-hidden /> {t("shortcuts")}
              </Menu.Item>
              {(whatsapp || email) && <Menu.Separator className="my-1 h-px bg-border" />}
              {whatsapp && (
                <Menu.Item className={item} render={<a href={whatsapp.href} target="_blank" rel="noopener noreferrer" />}>
                  <MessageCircle aria-hidden /> {t("whatsapp")}
                </Menu.Item>
              )}
              {email && (
                <Menu.Item className={item} render={<a href={email.href} />}>
                  <Mail aria-hidden /> {t("email")}
                </Menu.Item>
              )}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      <Dialog.Root open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-[70] bg-ink/40 backdrop-blur-[2px] transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-[70] grid max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl border bg-card p-6 shadow-float transition-all data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <div className="flex items-start justify-between gap-3">
              <Dialog.Title className="font-heading text-3xl font-semibold">{t(open === "shortcuts" ? "shortcuts" : "guides")}</Dialog.Title>
              <Dialog.Close render={<Button variant="ghost" size="icon-lg" aria-label={t("close")} />}>
                <X aria-hidden />
              </Dialog.Close>
            </div>
            {open === "shortcuts" ? (
              <>
                <Dialog.Description className="text-base text-muted-foreground">{t("shortcutsHint")}</Dialog.Description>
                <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-base">
                  {SHORTCUTS.map(([keys, label]) => (
                    <div key={label} className="contents">
                      <dt>
                        <kbd className="rounded-md border bg-muted px-2 py-0.5 font-mono text-sm whitespace-nowrap">{keys}</kbd>
                      </dt>
                      <dd className="text-muted-foreground">{k(label)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <ol className="grid gap-4">
                {GUIDES.map((g, i) => (
                  <li key={g} className="grid grid-cols-[auto_1fr] gap-x-3">
                    <span aria-hidden className="row-span-2 grid size-7 place-items-center rounded-full bg-muted text-sm font-semibold">
                      {i + 1}
                    </span>
                    <h3 className="font-semibold">{t(`guide.${g}.title`)}</h3>
                    <p className="text-base text-muted-foreground">{t(`guide.${g}.body`)}</p>
                  </li>
                ))}
              </ol>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
